import { Inject, Injectable, Logger, BadRequestException } from '@nestjs/common';
import { PayoutStatus, Prisma, RefundStatus, WebhookEvent, WebhookProcessingStatus } from '@prisma/client';
import { createHash } from 'crypto';
import { PaymentRepository } from './payment.repository';
import { PaymentService } from './payment.service';
import { PayoutService } from './payout.service';
import { AuditService } from './audit.service';
import { PaymentProviderFactory } from './providers/payment-provider.factory';
import { PAYMENT_PROVIDER, PaymentProvider } from './payment-provider.interface';

import { PrismaService } from '../../database/prisma.service';
import { WalletService } from './wallet.service';

export interface WebhookRequest {
  /** Raw, byte-for-byte request body. Signature verification depends on it. */
  rawBody: string;
  signature?: string;
  timestamp?: string;
  provider?: string;
}

const MAX_WEBHOOK_ATTEMPTS = 5;

/**
 * Provider event ingestion (TRD §43, §5.6).
 *
 * The order of operations is deliberate and non-negotiable:
 * verify signature → persist raw event → dedupe → process.
 *
 * A webhook is never trusted just because it arrived. Processing only happens
 * after the event is durably stored, so a crash mid-processing still leaves a
 * record to replay from.
 */
@Injectable()
export class WebhookService {
  private readonly logger = new Logger(WebhookService.name);

  constructor(
    private readonly repository: PaymentRepository,
    private readonly prisma: PrismaService,
    private readonly paymentService: PaymentService,
    private readonly payoutService: PayoutService,
    private readonly walletService: WalletService,
    private readonly audit: AuditService,
    private readonly providerFactory: PaymentProviderFactory,
    @Inject(PAYMENT_PROVIDER) private readonly provider: PaymentProvider,
  ) {}

  async handleWebhook(request: WebhookRequest) {
    const providerId = request.provider ?? 'CASHFREE';

    // 1. Verify. An unsigned or mis-signed payload is discarded unread.
    const verification = this.provider.verifyWebhook({
      rawBody: request.rawBody,
      signature: request.signature,
      timestamp: request.timestamp,
    });

    if (!verification.valid) {
      this.logger.error('Rejected webhook: signature verification failed');
      // Persist the rejection for forensics without crashing on duplicate invalid hashes (P2002).
      try {
        await this.repository.createWebhookEvent({
          provider: providerId,
          eventType: 'UNVERIFIED',
          eventHash: this.hash(`${providerId}:${request.rawBody}`),
          payload: { raw: request.rawBody } as Prisma.InputJsonValue,
          signatureValid: false,
        });
      } catch (err: any) {
        if (err?.code !== 'P2002') {
          this.logger.warn(`Could not persist rejected webhook telemetry: ${err?.message}`);
        }
      }
      throw new BadRequestException('Invalid webhook signature');
    }

    if (request.timestamp) {
      const parsedTs = Number(request.timestamp);
      if (Number.isFinite(parsedTs)) {
        const tsMs = parsedTs < 1e12 ? parsedTs * 1000 : parsedTs;
        if (Math.abs(Date.now() - tsMs) > 15 * 60 * 1000) {
          throw new BadRequestException('Webhook timestamp outside acceptable replay window');
        }
      }
    }

    const event = verification.event;
    const eventType = event?.eventType ?? 'UNKNOWN';
    const providerEventId = event?.providerEventId ?? null;

    // 2. Dedupe on a content hash: providers retry, and replaying a settled
    //    event must never move money a second time.
    const eventHash = this.hash(
      `${providerId}:${providerEventId ?? ''}:${request.rawBody}`,
    );

    let stored = await this.repository.findWebhookEventByHash(eventHash);
    if (stored) return this.process(stored);

    try {
      stored = await this.repository.createWebhookEvent({
        provider: providerId,
        eventType,
        providerEventId,
        eventHash,
        payload: event as unknown as Prisma.InputJsonValue,
        signatureValid: true,
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
      const existing = await this.repository.findWebhookEventByHash(eventHash);
      if (!existing) throw error;
      return this.process(existing);
    }

    // Also persist into dedicated CashfreeWebhookEvent table
    await this.prisma.cashfreeWebhookEvent.create({
      data: {
        provider: providerId.toLowerCase(),
        eventKey: eventHash,
        eventType,
        payloadHash: this.hash(request.rawBody),
        payload: event as unknown as Prisma.InputJsonValue,
        processedAt: new Date(),
      },
    }).catch((err) => this.logger.warn(`CashfreeWebhookEvent record skipped: ${err.message}`));

    return this.process(stored);
  }

  /**
   * Dispatches a stored event to its handler.
   *
   * On failure the event is marked FAILED and left for retry rather than
   * being lost — after {@link MAX_WEBHOOK_ATTEMPTS} it moves to DEAD_LETTER
   * for human review.
   */
  private async process(stored: WebhookEvent) {
    if (stored.processingStatus === WebhookProcessingStatus.PROCESSED) {
      return { status: 'DUPLICATE', id: stored.id };
    }
    if (stored.processingStatus === WebhookProcessingStatus.DEAD_LETTER) {
      return { status: 'DEAD_LETTER', id: stored.id };
    }
    if (!await this.repository.claimWebhookEvent(stored.id, stored.attempts, MAX_WEBHOOK_ATTEMPTS)) {
      return { status: 'IN_PROGRESS', id: stored.id };
    }
    const attempts = stored.attempts + 1;
    try {
      await this.dispatch(stored);
      await this.repository.finishWebhookAttempt(stored.id, attempts, {
        processingStatus: WebhookProcessingStatus.PROCESSED,
        processedAt: new Date(),
        lastError: null,
      });
      return { status: 'PROCESSED', id: stored.id };
    } catch (error) {
      const dead = attempts >= MAX_WEBHOOK_ATTEMPTS;

      this.logger.error(
        `Webhook ${stored.id} (${stored.eventType}) failed on attempt ${attempts}: ${(error as Error).message}`,
      );

      await this.repository.finishWebhookAttempt(stored.id, attempts, {
        processedAt: null,
        processingStatus: dead
          ? WebhookProcessingStatus.DEAD_LETTER
          : WebhookProcessingStatus.FAILED,
        lastError: (error as Error).message?.slice(0, 2000) ?? 'Unknown error',
      });

      // Never surface a processing failure as an auth-style 400 to the
      // provider; the event is stored and will be retried.
      return { status: dead ? 'DEAD_LETTER' : 'FAILED', id: stored.id };
    }
  }

  private async dispatch(stored: any) {
    const payload = stored.payload ?? {};
    const type: string = stored.eventType ?? '';

    switch (type) {
      case 'PAYMENT_SUCCESS':
      case 'PAYMENT_SUCCESSFUL':
      case 'PAYMENT_SUCCESS_WEBHOOK':
      case 'ORDER_PAID_SUCCESS':
      case 'PAYMENT_FAILED':
      case 'PAYMENT_FAILED_WEBHOOK': {
        const providerOrderId = payload?.data?.order?.order_id ?? payload?.data?.order_id;
        const cfPaymentId = payload?.data?.payment?.cf_payment_id
          ? String(payload.data.payment.cf_payment_id)
          : undefined;

        // 1. Check if this order is a Brand Wallet Add Money payment
        if (providerOrderId && (type.includes('SUCCESS') || type.includes('PAID'))) {
          const addMoneyResult = await this.walletService.processWebhookPayment(
            providerOrderId,
            cfPaymentId,
          );
          if (addMoneyResult) {
            this.logger.log(`Webhook: Successfully credited BrandWallet for order ${providerOrderId}`);
            return { status: 'PROCESSED_WALLET_TOPUP', orderId: providerOrderId };
          }
        }

        const payment = providerOrderId
          ? await this.repository.findPaymentByProviderOrderId(providerOrderId)
          : null;
        if (!payment) return;

        // Re-read from the provider rather than trusting the payload body:
        // the signature proves origin, not that the body is current.
        await this.paymentService.syncPaymentStatus(payment.id);
        return this.audit.record({
          action: 'WEBHOOK_PAYMENT_EVENT',
          entityType: 'PAYMENT',
          entityId: payment.id,
          metadata: { eventType: type, providerEventId: stored.providerEventId ?? null },
        }, { actorType: 'WEBHOOK' });
      }

      case 'REFUND_SUCCESS':
      case 'REFUND_STATUS':
      case 'REFUND_STATUS_WEBHOOK': {
        const providerRefundId = payload?.data?.refund?.cf_refund_id ?? payload?.data?.refund_id;
        if (!providerRefundId) return;
        const refund = await this.repository.findRefundByProviderRefundId(providerRefundId);
        if (!refund) return;

        const status = payload?.data?.refund?.refund_status ?? payload?.data?.refund_status;
        return this.paymentService.applyRefundStatus(refund.id, this.mapRefundStatus(status));
      }

      case 'PAYOUT_SUCCESS':
      case 'PAYOUT_FAILED':
      case 'PAYOUT_REVERSED':
      case 'PAYOUT_STATUS':
      case 'TRANSFER_SUCCESS':
      case 'TRANSFER_FAILED':
      case 'TRANSFER_REVERSED': {
        const transferData = payload?.data?.transfer ?? payload?.data ?? {};
        const providerPayoutId =
          transferData.cf_transfer_id ??
          transferData.transfer_id ??
          transferData.referenceId ??
          payload?.data?.transfer_id ??
          payload?.data?.referenceId;
        if (!providerPayoutId) return;
        const payout = await (
          (this.repository as any).findPayoutByProviderId?.(providerPayoutId) ??
          this.repository.findPayoutByProviderPayoutId(providerPayoutId)
        );
        if (!payout) return;

        const rawStatus =
          transferData.status ??
          (type.includes('FAILED') || type.includes('REVERSED')
            ? 'FAILED'
            : type.includes('SUCCESS')
              ? 'SUCCESS'
              : undefined);
        await this.payoutService.applyPayoutStatus(
          payout.id,
          this.mapPayoutStatus(rawStatus),
          transferData.status_description,
          undefined,
          'webhook',
        );
        return this.audit.record({
          action: 'WEBHOOK_PAYOUT_EVENT',
          entityType: 'PAYOUT',
          entityId: payout.id,
          metadata: { eventType: type, providerEventId: stored.providerEventId ?? null },
        }, { actorType: 'WEBHOOK' });
      }

      default:
        // Unknown event types are stored and ignored; new provider events must
        // never break ingestion for the ones we do handle.
        this.logger.debug(`No handler for webhook event type ${type}`);
        return;
    }
  }

  /** Replays events that failed, e.g. from an admin action or a cron sweep. */
  async retryStalledEvents(take = 20) {
    await this.repository.deadLetterExhaustedWebhookEvents(MAX_WEBHOOK_ATTEMPTS);
    const stalled = await this.repository.findStalledWebhookEvents(MAX_WEBHOOK_ATTEMPTS, take);
    const results = [];
    for (const event of stalled) {
      results.push(await this.process(event));
    }
    return results;
  }

  async listEvents(options: { status?: WebhookProcessingStatus; take?: number } = {}) {
    return this.repository.listWebhookEvents(options);
  }

  private mapRefundStatus(status?: string): RefundStatus {
    switch ((status ?? '').toUpperCase()) {
      case 'SUCCESS':
      case 'SUCCESSFUL':
        return RefundStatus.COMPLETED;
      case 'FAILED':
      case 'CANCELLED':
        return RefundStatus.FAILED;
      default:
        return RefundStatus.PROCESSING;
    }
  }

  private mapPayoutStatus(status?: string): PayoutStatus {
    switch ((status ?? '').toUpperCase()) {
      case 'SUCCESS':
      case 'COMPLETED':
        return PayoutStatus.COMPLETED;
      case 'FAILED':
      case 'REJECTED':
      case 'REVERSED':
        return PayoutStatus.FAILED;
      default:
        return PayoutStatus.PROCESSING;
    }
  }

  private hash(input: string): string {
    return createHash('sha256').update(input).digest('hex');
  }
}
