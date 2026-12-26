import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { FinancialAccountType, PayoutStatus } from '@prisma/client';
import { PaymentRepository, PrismaLike } from './payment.repository';
import { LedgerService } from './ledger.service';
import { AuditService } from './audit.service';
import { PaymentProviderFactory } from './providers/payment-provider.factory';
import { CreatePayoutResult, PAYMENT_PROVIDER, PaymentProvider, PayoutRejectedError } from './payment-provider.interface';
import { toMinor } from './money.util';

/** Legal payout status transitions (TRD §31). */
const PAYOUT_TRANSITIONS: Record<PayoutStatus, PayoutStatus[]> = {
  [PayoutStatus.PENDING]: [
    PayoutStatus.PROCESSING,
    PayoutStatus.COMPLETED,
    PayoutStatus.CANCELLED,
    PayoutStatus.FAILED,
  ],
  [PayoutStatus.PROCESSING]: [PayoutStatus.COMPLETED, PayoutStatus.FAILED],
  // A failed payout is retryable; completed and cancelled are terminal.
  [PayoutStatus.FAILED]: [PayoutStatus.PROCESSING, PayoutStatus.CANCELLED],
  [PayoutStatus.COMPLETED]: [],
  [PayoutStatus.CANCELLED]: [],
};

const MAX_PAYOUT_ATTEMPTS = 5;

@Injectable()
export class PayoutService {
  private readonly logger = new Logger(PayoutService.name);

  constructor(
    private readonly repository: PaymentRepository,
    private readonly ledger: LedgerService,
    private readonly audit: AuditService,
    private readonly providerFactory: PaymentProviderFactory,
    @Inject(PAYMENT_PROVIDER) private readonly provider: PaymentProvider,
  ) {}

  // ------------------------------------------------------------ beneficiaries

  /**
   * Registers an influencer's payout destination.
   *
   * Only the provider-issued token and non-sensitive display metadata are
   * stored. Raw bank credentials never reach Zerify's database (TRD §16).
   */
  async upsertBeneficiary(params: {
    influencerProfileId: string;
    provider?: string;
    providerBeneficiaryId?: string;
    kycStatus?: string;
    beneficiaryStatus?: string;
    accountHolderName?: string;
    bankName?: string;
    accountLast4?: string;
    ifscCode?: string;
    trustedAdminUpdate?: boolean;
  }) {
    if (params.accountLast4 && !/^\d{4}$/.test(params.accountLast4)) {
      throw new BadRequestException('accountLast4 must be exactly four digits');
    }

    const existing = await this.repository.findBeneficiaryByInfluencer(params.influencerProfileId);
    const kycStatus = params.trustedAdminUpdate
      ? params.kycStatus ?? existing?.kycStatus ?? 'PENDING'
      : 'PENDING';
    const beneficiaryStatus = params.trustedAdminUpdate
      ? params.beneficiaryStatus ?? existing?.beneficiaryStatus ?? 'PENDING'
      : 'PENDING';
    const providerBeneficiaryId = params.trustedAdminUpdate
      ? params.providerBeneficiaryId ?? existing?.providerBeneficiaryId ?? null
      : existing?.providerBeneficiaryId ?? null;

    return this.repository.upsertBeneficiary(params.influencerProfileId, {
      provider: params.provider ?? 'CASHFREE',
      providerBeneficiaryId,
      kycStatus,
      beneficiaryStatus,
      accountHolderName: params.accountHolderName ?? null,
      bankName: params.bankName ?? null,
      accountLast4: params.accountLast4 ?? null,
      ifscCode: params.ifscCode ?? null,
      verifiedAt: params.trustedAdminUpdate && kycStatus === 'VERIFIED' ? new Date() : null,
    });
  }

  async getBeneficiary(influencerProfileId: string) {
    return this.repository.findBeneficiaryByInfluencer(influencerProfileId);
  }

  // ------------------------------------------------------------------ payouts

  /**
   * Creates and dispatches a payout (TRD §34).
   *
   * Guarded four ways: the beneficiary must be KYC-verified, no payout for the
   * same influencer+campaign may be in flight or completed, the influencer's
   * payable balance must cover it, and the idempotency key must be unused.
   */
  async createPayout(params: {
    influencerProfileId: string;
    campaignId?: string | null;
    amount?: string | number;
    currency?: string;
    idempotencyKey?: string;
    tdsPercent?: number;
    invoiceReference?: string;
  }) {
    const currency = (params.currency ?? 'INR').toUpperCase();

    if (params.idempotencyKey) {
      const existing = await this.repository.findPayoutByIdempotencyKey(params.idempotencyKey);
      if (existing) {
        this.logger.debug(`Replaying payout for key=${params.idempotencyKey}`);
        return existing;
      }
    }

    const beneficiary = await this.repository.findBeneficiaryByInfluencer(
      params.influencerProfileId,
    );
    if (!beneficiary) {
      throw new BadRequestException('Influencer has no payout beneficiary configured');
    }
    // Paying an unverified destination is how money leaves the platform for
    // good — refuse it outright (TRD §16).
    if (beneficiary.kycStatus !== 'VERIFIED' || beneficiary.beneficiaryStatus !== 'ACTIVE') {
      throw new ForbiddenException(
        `Beneficiary is not payout-ready (kyc=${beneficiary.kycStatus}, status=${beneficiary.beneficiaryStatus})`,
      );
    }
    if (!beneficiary.providerBeneficiaryId) {
      throw new BadRequestException('Beneficiary has no provider reference');
    }

    if (params.campaignId) {
      const blocking = await this.repository.findBlockingPayout(
        params.influencerProfileId,
        params.campaignId,
      );
      if (blocking) {
        throw new ConflictException(
          `A payout for this campaign is already ${blocking.status} (${blocking.id})`,
        );
      }

      // Campaign money under an open dispute is frozen for everyone (PRD §24).
      const dispute = await this.repository.findOpenDisputeForCampaign(params.campaignId);
      if (dispute) {
        throw new ConflictException(
          `Campaign is under an open dispute (${dispute.id}); payouts blocked until resolution`,
        );
      }
    }

    if (params.amount !== undefined && Number(params.amount) <= 0) {
      throw new BadRequestException('Payout amount must be positive');
    }

    // Reserve balance + post ledger hold atomically under an influencer row lock before dispatching
    const tdsPercent = params.tdsPercent ?? 10;
    const payout = await this.repository.runInTransaction(async (client) => {
      await (this.repository as any).lockInfluencerRow?.(params.influencerProfileId, client);

      const payableBalance = await this.ledger.getBalance(
        {
          ownerType: 'INFLUENCER',
          ownerId: params.influencerProfileId,
          accountType: 'INFLUENCER_PAYABLE' as any,
          currency,
        },
        client,
      );

      const grossMinor =
        params.amount !== undefined ? BigInt(toMinor(params.amount, currency)) : payableBalance;

      if (grossMinor <= 0n) {
        throw new BadRequestException('Nothing payable for this influencer');
      }
      if (grossMinor > payableBalance) {
        throw new ConflictException(
          `Requested payout exceeds the influencer's payable balance`,
        );
      }

      // TDS is withheld at source; both net payout and TDS reserve leave INFLUENCER_PAYABLE.
      const tdsAmountMinor =
        tdsPercent > 0
          ? (grossMinor * BigInt(Math.round(tdsPercent * 100))) / 10000n
          : 0n;
      const netPayoutMinor = grossMinor - tdsAmountMinor;

      const created = await this.repository.createPayout(
        {
          influencerProfileId: params.influencerProfileId,
          campaignId: params.campaignId ?? null,
          beneficiaryId: beneficiary.id,
          provider: beneficiary.provider ?? 'CASHFREE',
          amountMinor: netPayoutMinor,
          currency,
          grossAmountMinor: grossMinor,
          tdsAmountMinor,
          netPayoutMinor,
          taxCategory: tdsAmountMinor > 0n ? 'TDS_194J' : null,
          invoiceReference: params.invoiceReference ?? null,
          idempotencyKey:
            params.idempotencyKey ??
            `payout:${params.influencerProfileId}:${params.campaignId ?? 'wallet'}:${grossMinor}`,
        },
        client,
      );

      await this.ledger.recordPayoutInitiated(
        {
          payoutId: created.id,
          influencerProfileId: created.influencerProfileId,
          campaignId: created.campaignId,
          netAmountMinor: netPayoutMinor,
          tdsAmountMinor,
          currency: created.currency,
        },
        client,
      );

      return created;
    });

    // The provider call happens outside any transaction: a network round trip
    // must never hold a database transaction open.
    return this.dispatch(payout.id);
  }

  /**
   * Sends a payout to the provider. Split out so retries reuse the same path.
   *
   * The transfer id is stored before the provider is called, so a crash or a
   * timeout leaves a PROCESSING payout that can be looked up, never one whose
   * money was returned while the transfer went through.
   */
  private async dispatch(payoutId: string) {
    const payout = await this.repository.findPayoutById(payoutId);
    if (!payout) throw new NotFoundException(`Payout ${payoutId} not found`);

    if (!PAYOUT_TRANSITIONS[payout.status]?.includes(PayoutStatus.PROCESSING)) {
      throw new ConflictException(`Payout ${payoutId} cannot be dispatched from ${payout.status}`);
    }
    if (payout.attempts >= MAX_PAYOUT_ATTEMPTS) {
      throw new ConflictException(
        `Payout ${payoutId} exhausted its ${MAX_PAYOUT_ATTEMPTS} attempts`,
      );
    }

    const beneficiary = payout.beneficiaryId
      ? await this.repository.findBeneficiaryById(payout.beneficiaryId)
      : null;
    if (!beneficiary?.providerBeneficiaryId) {
      throw new BadRequestException('Payout has no provider beneficiary reference');
    }

    const provider = this.providerFactory.getProvider(payout.provider);
    // A failed id cannot be reused, so every attempt has its own.
    const attempt = payout.attempts + 1;
    const transferId = `${payout.id.replace(/[^A-Za-z0-9]/g, '_')}_${attempt}`;
    await this.repository.runInTransaction(async (client) => {
      await this.repository.updatePayout(
        payout.id,
        {
          status: PayoutStatus.PROCESSING,
          providerPayoutId: transferId,
          attempts: attempt,
          lastAttemptAt: new Date(),
        },
        client,
      );
      await this.audit.record(
        {
          action: 'PAYOUT_DISPATCHED',
          entityType: 'PAYOUT',
          entityId: payout.id,
          previousStatus: payout.status,
          newStatus: PayoutStatus.PROCESSING,
          metadata: {
            influencerProfileId: payout.influencerProfileId,
            campaignId: payout.campaignId ?? null,
            providerPayoutId: transferId,
            attempt,
          },
        },
        { actorType: 'SYSTEM' },
        client,
      );
    });

    let result: CreatePayoutResult;
    try {
      result = await provider.createPayout({
        payoutId: transferId,
        beneficiaryReference: beneficiary.providerBeneficiaryId,
        amountMinor: Number(payout.amountMinor),
        currency: payout.currency,
      });
    } catch (err) {
      if (err instanceof PayoutRejectedError) {
        await this.applyPayoutStatus(payout.id, PayoutStatus.FAILED, err.message.slice(0, 500));
        throw err;
      }
      this.logger.error(
        `Payout ${payout.id} outcome unknown, left in progress: ${(err as Error)?.message}`,
      );
      return this.getPayout(payout.id);
    }

    return this.applyPayoutStatus(
      payout.id,
      this.mapProviderPayoutStatus(result.status),
      result.failureReason,
    );
  }

  /**
   * Retries a failed payout (TRD §15). Attempt counting is enforced.
   *
   * The failure returned the money to the creator's balance, so the retry has
   * to take it out again before anything is sent.
   */
  async retryPayout(payoutId: string) {
    await this.repository.runInTransaction(async (client) => {
      await this.repository.lockPayoutRow(payoutId, client);
      const payout = await this.repository.findPayoutById(payoutId, client);
      if (!payout) throw new NotFoundException(`Payout ${payoutId} not found`);
      if (payout.status !== PayoutStatus.FAILED) {
        throw new ConflictException(`Only FAILED payouts can be retried (is ${payout.status})`);
      }
      if (!payout.beneficiaryId) {
        throw new ConflictException(
          'This withdrawal cannot be retried. The money is back in the creator\'s balance, so they can withdraw it again.',
        );
      }
      if (payout.attempts >= MAX_PAYOUT_ATTEMPTS) {
        throw new ConflictException(
          `Payout ${payoutId} exhausted its ${MAX_PAYOUT_ATTEMPTS} attempts`,
        );
      }

      await this.repository.lockInfluencerRow(payout.influencerProfileId, client);
      const balance = await this.ledger.getBalance(
        {
          ownerType: 'INFLUENCER',
          ownerId: payout.influencerProfileId,
          accountType: FinancialAccountType.INFLUENCER_PAYABLE,
          currency: payout.currency,
        },
        client,
      );
      const tdsAmountMinor = payout.tdsAmountMinor ?? 0n;
      if (payout.amountMinor + tdsAmountMinor > balance) {
        throw new ConflictException(`Requested payout exceeds the influencer's payable balance`);
      }
      await this.ledger.recordPayoutInitiated(
        {
          payoutId: payout.id,
          influencerProfileId: payout.influencerProfileId,
          campaignId: payout.campaignId,
          netAmountMinor: payout.amountMinor,
          tdsAmountMinor,
          currency: payout.currency,
          attempt: payout.attempts + 1,
        },
        client,
      );
      // Forget the failed transfer, so a status check cannot settle the new attempt with it.
      await this.repository.updatePayout(
        payout.id,
        { status: PayoutStatus.PENDING, providerPayoutId: null },
        client,
      );
    });
    return this.dispatch(payoutId);
  }

  async getPayout(id: string) {
    const payout = await this.repository.findPayoutById(id);
    if (!payout) throw new NotFoundException(`Payout ${id} not found`);
    return payout;
  }

  /**
   * Reconciles local payout state with the provider, applying webhook-missed
   * transitions (TRD §25).
   */
  async syncPayoutStatus(payoutId: string) {
    const payout = await this.getPayout(payoutId);
    if (!payout.providerPayoutId) {
      throw new BadRequestException('Payout has not been dispatched yet');
    }
    if (payout.status === PayoutStatus.COMPLETED || payout.status === PayoutStatus.CANCELLED) {
      return payout;
    }

    const provider = this.providerFactory.getProvider(payout.provider);
    const status = await provider.getPayout(payout.providerPayoutId);
    return this.applyPayoutStatus(payoutId, this.mapProviderPayoutStatus(status.status), status.failureReason);
  }

  async applyPayoutStatus(
    payoutId: string,
    status: PayoutStatus,
    failureReason?: string,
    failureCode?: string,
    source: 'webhook' | 'api' = 'api',
  ) {
    return this.repository.runInTransaction(async (client) => {
      await this.repository.lockPayoutRow(payoutId, client);
      const payout = await this.repository.findPayoutById(payoutId, client);
      if (!payout) throw new NotFoundException(`Payout ${payoutId} not found`);
      if (payout.status === status) return payout;

      if (!PAYOUT_TRANSITIONS[payout.status]?.includes(status)) {
        if (payout.status === PayoutStatus.COMPLETED && status === PayoutStatus.FAILED) {
          this.logger.error(`Payout ${payoutId} was returned after completion and needs a manual refund`);
        }
        this.logger.warn(
          `Ignoring illegal payout transition ${payout.status} → ${status} for ${payoutId}`,
        );
        return payout;
      }

      const updated = await this.repository.updatePayout(
        payoutId,
        {
          status,
          failureReason: failureReason ?? null,
          failureCode: failureCode ?? null,
        },
        client,
      );

      await this.audit.record(
        {
          action: status === PayoutStatus.COMPLETED ? 'PAYOUT_COMPLETED' : 'PAYOUT_STATUS_UPDATED',
          entityType: 'PAYOUT',
          entityId: payoutId,
          previousStatus: payout.status,
          newStatus: status,
          metadata: { failureReason: failureReason ?? null },
        },
        { actorType: source === 'webhook' ? 'WEBHOOK' : 'SYSTEM' },
        client,
      );

      if (status === PayoutStatus.COMPLETED) {
        await this.onPayoutCompleted(updated, client);
      } else if (status === PayoutStatus.FAILED) {
        // Withdrawals took a fee on top of the net amount and tax; return it as well.
        const tdsAmountMinor = payout.tdsAmountMinor ?? 0n;
        const feeAmountMinor =
          (payout.grossAmountMinor ?? 0n) - payout.amountMinor - tdsAmountMinor;
        await this.ledger.recordPayoutFailed(
          {
            payoutId: payout.id,
            influencerProfileId: payout.influencerProfileId,
            netAmountMinor: payout.amountMinor,
            tdsAmountMinor,
            feeAmountMinor: feeAmountMinor > 0n ? feeAmountMinor : 0n,
            currency: payout.currency,
            attempt: payout.attempts,
          },
          client,
        );
      }

      return updated;
    });
  }

  /** Marks the campaign's paid-out total once money has actually left. */
  private async onPayoutCompleted(payout: any, client: PrismaLike) {
    if (!payout.campaignId) return;

    await this.repository.lockCampaignRow(payout.campaignId, client);
    const finance = await this.repository.findCampaignFinance(payout.campaignId, client);
    if (!finance) return;

    const paidGrossMinor = payout.grossAmountMinor ?? payout.amountMinor;
    const paidOutAmountMinor = finance.paidOutAmountMinor + paidGrossMinor;
    await this.repository.upsertCampaignFinance(
      payout.campaignId,
      { paidOutAmountMinor },
      client,
    );
  }

  async listPayouts(influencerProfileId: string, status?: PayoutStatus) {
    return this.repository.listPayoutsForInfluencer(influencerProfileId, { status });
  }

  private mapProviderPayoutStatus(status: string): PayoutStatus {
    switch ((status || '').toUpperCase()) {
      case 'COMPLETED':
        return PayoutStatus.COMPLETED;
      case 'FAILED':
        return PayoutStatus.FAILED;
      default:
        // Not settled, or not known: the money stays reserved.
        return PayoutStatus.PROCESSING;
    }
  }
}
