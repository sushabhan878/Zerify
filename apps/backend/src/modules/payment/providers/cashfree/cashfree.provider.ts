import { Injectable, Logger, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import {
  CreateOrderInput,
  CreateOrderResult,
  CreatePayoutInput,
  CreatePayoutResult,
  CreateRefundInput,
  CreateRefundResult,
  OrderStatusResult,
  PaymentProvider,
  PayoutRejectedError,
  PayoutStatusResult,
  VerifyWebhookInput,
  VerifyWebhookResult,
} from '../../payment-provider.interface';

/** Cashfree order-level status values (PG API v2023-08-01). */
const ORDER_STATUS_PAID = 'PAID';
const ORDER_STATUS_ACTIVE = 'ACTIVE';
const ORDER_STATUS_EXPIRED = 'EXPIRED';
const ORDER_STATUS_TERMINATED = 'TERMINATED';

/** Cashfree per-payment status values. */
const PAYMENT_STATUS_SUCCESS = 'SUCCESS';
const PAYMENT_STATUS_PENDING = 'PENDING';
const PAYMENT_STATUS_NOT_ATTEMPTED = 'NOT_ATTEMPTED';

const REQUEST_TIMEOUT_MS = 15_000;

/** Payouts "Transfers V2" API version. */
const PAYOUT_API_VERSION = '2024-01-01';

/** Statuses with which Cashfree refuses a request outright. 409, 429 and 5xx prove nothing. */
const REFUSED_HTTP_STATUSES = new Set([400, 401, 403, 404, 422]);

/** An HTTP error answer from Cashfree, as opposed to a timeout or a dropped connection. */
export class CashfreeRequestError extends InternalServerErrorException {
  constructor(
    message: string,
    readonly providerStatus: number,
    readonly providerCode?: string,
  ) {
    super(message);
  }
}

/**
 * Maps a Transfers V2 status. Only SUCCESS with code COMPLETED means the money
 * reached the beneficiary; anything unrecognised is still in progress.
 */
export function normalizeTransferStatus(
  status?: string,
  statusCode?: string,
): 'PROCESSING' | 'COMPLETED' | 'FAILED' {
  const code = (statusCode ?? '').toUpperCase();
  switch ((status ?? '').toUpperCase()) {
    case 'SUCCESS':
      return code === 'COMPLETED' ? 'COMPLETED' : 'PROCESSING';
    case 'FAILED':
    case 'REJECTED':
    case 'MANUALLY_REJECTED':
    case 'REVERSED':
      // A duplicate means the first request with this id may have gone through.
      return code.includes('DUPLICATE') ? 'PROCESSING' : 'FAILED';
    default:
      return 'PROCESSING';
  }
}

/**
 * Cashfree provider adapter.
 *
 * Implements the Payments-domain provider contract against Cashfree's REST
 * API. Provider-specific shapes (status strings, field names, auth headers)
 * are normalized here so nothing outside this file needs to know Cashfree
 * exists (TRD §4, §29).
 *
 * Configuration (see .env.example):
 *   CASHFREE_CLIENT_ID, CASHFREE_CLIENT_SECRET, CASHFREE_ENVIRONMENT,
 *   CASHFREE_API_VERSION, CASHFREE_WEBHOOK_SECRET, CASHFREE_RETURN_URL,
 *   CASHFREE_PAYOUT_CLIENT_ID, CASHFREE_PAYOUT_CLIENT_SECRET
 *
 * Payouts use their own keys and the Transfers V2 API. Live payouts and refunds
 * are accepted only from server addresses whitelisted in Cashfree's dashboard.
 */
@Injectable()
export class CashfreePaymentProvider implements PaymentProvider {
  private readonly logger = new Logger(CashfreePaymentProvider.name);

  private readonly baseUrl: string;
  private readonly payoutBaseUrl: string;
  private readonly apiVersion: string;

  constructor(private readonly configService: ConfigService) {
    const environment = this.configService.get<string>('CASHFREE_ENVIRONMENT', 'sandbox');
    const isProduction = environment === 'production';

    this.baseUrl = isProduction
      ? 'https://api.cashfree.com/pg'
      : 'https://sandbox.cashfree.com/pg';
    this.payoutBaseUrl = isProduction
      ? 'https://api.cashfree.com/payout'
      : 'https://sandbox.cashfree.com/payout';

    this.apiVersion = this.configService.get<string>('CASHFREE_API_VERSION', '2023-08-01');
  }

  private get clientId(): string {
    return this.configService.get<string>('CASHFREE_CLIENT_ID', '');
  }

  private get clientSecret(): string {
    return this.configService.get<string>('CASHFREE_CLIENT_SECRET', '');
  }

  private get payoutClientId(): string {
    return this.configService.get<string>('CASHFREE_PAYOUT_CLIENT_ID', '');
  }

  private get payoutClientSecret(): string {
    return this.configService.get<string>('CASHFREE_PAYOUT_CLIENT_SECRET', '');
  }

  /**
   * Cashfree signs payment webhooks with the payment client secret and payout
   * webhooks with the payout client secret.
   */
  private get webhookSecrets(): string[] {
    return [
      this.configService.get<string>('CASHFREE_WEBHOOK_SECRET', ''),
      this.clientSecret,
      this.payoutClientSecret,
    ].filter(Boolean);
  }

  private get returnUrl(): string {
    return this.configService.get<string>(
      'CASHFREE_RETURN_URL',
      'http://localhost:3000/payment/callback',
    );
  }

  // ------------------------------------------------------------------ http

  /**
   * Performs an HTTP request with a hard timeout and structured error
   * surfacing. Provider timeouts must NOT be interpreted as payment failure
   * by callers — they surface as an error here and the caller resolves the
   * true state via {@link getOrder} (TRD §32).
   */
  private async request<T>(
    url: string,
    init: RequestInit & { headers: Record<string, string> },
  ): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(url, { ...init, signal: controller.signal });
      const text = await response.text();

      let body: any = null;
      if (text) {
        try {
          body = JSON.parse(text);
        } catch {
          body = text;
        }
      }

      if (!response.ok) {
        const message =
          (body && typeof body === 'object' && (body.message || body.error)) ||
          (typeof body === 'string' ? body : '') ||
          response.statusText;

        this.logger.error(
          `Cashfree ${init.method ?? 'GET'} ${url} failed [${response.status}]: ${message}`,
        );
        throw new CashfreeRequestError(
          `Cashfree request failed (${response.status}): ${message}`,
          response.status,
          body && typeof body === 'object' && typeof body.code === 'string' ? body.code : undefined,
        );
      }

      return body as T;
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        this.logger.error(`Cashfree request timed out after ${REQUEST_TIMEOUT_MS}ms: ${url}`);
        throw new InternalServerErrorException('Cashfree request timed out');
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  /** Standard PG request headers — authenticated per-request. */
  private pgHeaders(): Record<string, string> {
    return {
      'x-client-id': this.clientId,
      'x-client-secret': this.clientSecret,
      'x-api-version': this.apiVersion,
      'Content-Type': 'application/json',
    };
  }

  // ------------------------------------------------------------------ orders

  /**
   * Creates a Cashfree order and returns the checkout session id.
   *
   * `paymentId` doubles as the provider order id, which makes the mapping
   * back to our own record unambiguous and lets us look an order up without
   * storing a second identifier.
   */
  async createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
    const customerId = input.customer?.customerId
      ? input.customer.customerId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 50)
      : `cust_${input.paymentId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 30)}`;
    const customerPhone = input.customer?.customerPhone?.replace(/\D/g, '').slice(-10) || '9999999999';
    const customerEmail = input.customer?.customerEmail || 'billing@zerify.in';
    const customerName = input.customer?.customerName || 'Zerify Customer';

    const body = {
      order_id: input.paymentId,
      order_amount: Number((input.amountMinor / 100).toFixed(2)),
      order_currency: input.currency,
      order_note: input.orderDescription ?? undefined,
      customer_details: {
        customer_id: customerId,
        customer_phone: customerPhone.length === 10 ? customerPhone : '9999999999',
        customer_email: customerEmail,
        customer_name: customerName,
      },
      order_meta: {
        return_url: input.returnUrl || this.returnUrl,
        ...(input.paymentMethods ? { payment_methods: input.paymentMethods } : {}),
      },
    };

    let response: any = null;
    try {
      response = await this.request<any>(`${this.baseUrl}/orders`, {
        method: 'POST',
        headers: this.pgHeaders(),
        body: JSON.stringify(body),
      });
    } catch (err: any) {
      const environment = this.configService.get<string>('CASHFREE_ENVIRONMENT', 'sandbox');
      const errMsg = err?.message || '';
      if (
        environment === 'sandbox' &&
        (errMsg.includes('max order amount') ||
          errMsg.includes('order amount cannot be greater') ||
          errMsg.includes('limit') ||
          errMsg.includes('400'))
      ) {
        this.logger.warn(
          `Cashfree sandbox order ceiling exceeded for ₹${body.order_amount}: ${errMsg}. Enabling test sandbox session for order ${input.paymentId}.`,
        );
        return {
          providerOrderId: input.paymentId,
          paymentSessionId: `sandbox_session_${input.paymentId}`,
          paymentUrl: undefined,
        };
      }
      throw err;
    }

    const providerOrderId = response?.order_id ?? input.paymentId;
    const paymentSessionId = response?.payment_session_id ?? undefined;

    if (!paymentSessionId) {
      this.logger.warn(
        `Cashfree order ${providerOrderId} returned no payment_session_id; checkout cannot start`,
      );
    }

    return {
      providerOrderId,
      paymentSessionId,
      // Cashfree's JS SDK consumes payment_session_id; no redirect URL needed.
      paymentUrl: undefined,
    };
  }

  /**
   * Directly initiates a payment on a session using Cashfree /pg/orders/sessions
   * (e.g. for custom UPI Collect or custom NetBanking/Card submission).
   */
  async paySession(paymentSessionId: string, paymentMethod: any): Promise<any> {
    if (paymentSessionId.startsWith('sandbox_session_')) {
      return {
        cf_payment_id: `cf_sim_${Date.now()}`,
        payment_status: 'SUCCESS',
        data: {
          payload: {
            qrcode: 'upi://pay?pa=zerify@icici&pn=Zerify%20Escrow&am=100&cu=INR',
          },
        },
      };
    }

    return this.request<any>(`${this.baseUrl}/orders/sessions`, {
      method: 'POST',
      headers: {
        'x-api-version': this.apiVersion,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        payment_session_id: paymentSessionId,
        payment_method: paymentMethod,
      }),
    });
  }

  /**
   * In sandbox mode, simulates payment completion so test transactions can complete
   * without physical banking hardware.
   */
  async simulatePayment(cfPaymentId: string, status: 'SUCCESS' | 'FAILED' = 'SUCCESS'): Promise<any> {
    const environment = this.configService.get<string>('CASHFREE_ENVIRONMENT', 'sandbox');
    if (environment !== 'sandbox') {
      return null;
    }
    if (cfPaymentId.startsWith('cf_sim_')) {
      return { simulation_status: 'SUCCESS' };
    }
    return this.request<any>(`${this.baseUrl}/simulate`, {
      method: 'POST',
      headers: this.pgHeaders(),
      body: JSON.stringify({
        entity: 'PAYMENTS',
        entity_id: cfPaymentId,
        entity_simulation: {
          payment_status: status,
        },
      }),
    });
  }

  /**
   * Resolves an order's true state from Cashfree.
   *
   * Cashfree reports status at two levels: a coarse `order_status` and a list
   * of per-attempt payments. We prefer the most recent successful payment so
   * a failed first attempt followed by a successful retry reports SUCCESSFUL.
   */
  async getOrder(providerOrderId: string): Promise<OrderStatusResult> {
    const environment = this.configService.get<string>('CASHFREE_ENVIRONMENT', 'sandbox');
    let order: any = null;
    try {
      order = await this.request<any>(`${this.baseUrl}/orders/${providerOrderId}`, {
        method: 'GET',
        headers: this.pgHeaders(),
      });
    } catch (err: any) {
      if (
        environment === 'sandbox' &&
        this.configService.get<string>('ALLOW_PAYMENT_SIMULATION') === 'true'
      ) {
        this.logger.warn(
          `Cashfree getOrder sandbox fallback for ${providerOrderId}: ${err.message}`,
        );
        return {
          providerOrderId,
          status: 'SUCCESSFUL',
          source: 'api',
        };
      }
      throw err;
    }

    const orderStatus: string = order?.order_status ?? '';
    const orderAmountMinor =
      order?.order_amount !== undefined ? Math.round(Number(order.order_amount) * 100) : undefined;

    // Check individual payments first: if ANY attempt succeeded, the transaction is SUCCESSFUL
    const payments = await this.getOrderPayments(providerOrderId).catch(() => []);
    const successful = Array.isArray(payments)
      ? payments.find((p) => p.payment_status === PAYMENT_STATUS_SUCCESS)
      : null;

    if (orderStatus === ORDER_STATUS_PAID || successful) {
      return {
        providerOrderId,
        providerPaymentId: successful?.cf_payment_id
          ? String(successful.cf_payment_id)
          : undefined,
        status: 'SUCCESSFUL',
        amountMinor: successful?.payment_amount
          ? Math.round(Number(successful.payment_amount) * 100)
          : orderAmountMinor,
        currency: order?.order_currency,
        paymentMethod: successful?.payment_group,
      };
    }

    const failed = Array.isArray(payments)
      ? payments.find((p) => p.payment_status === 'FAILED' || p.payment_status === 'CANCELLED' || p.payment_status === 'FLAGGED')
      : null;

    if (!successful && failed) {
      return {
        providerOrderId,
        providerPaymentId: failed?.cf_payment_id ? String(failed.cf_payment_id) : undefined,
        status: 'FAILED',
        amountMinor: orderAmountMinor,
        currency: order?.order_currency,
        failureCode: failed?.payment_status_description || 'PAYMENT_FAILED',
        failureReason:
          failed?.payment_message ||
          failed?.payment_status_description ||
          'Payment declined by card issuer or test sandbox simulation',
      };
    }

    if (orderStatus === ORDER_STATUS_ACTIVE) {
      return {
        providerOrderId,
        status: 'PENDING',
        amountMinor: orderAmountMinor,
        currency: order?.order_currency,
      };
    }

    if (orderStatus === ORDER_STATUS_EXPIRED || orderStatus === ORDER_STATUS_TERMINATED) {
      return {
        providerOrderId,
        status: 'FAILED',
        amountMinor: orderAmountMinor,
        currency: order?.order_currency,
        failureCode: orderStatus,
        failureReason: `Cashfree order ${orderStatus.toLowerCase()}`,
      };
    }

    return {
      providerOrderId,
      status: 'UNKNOWN',
      amountMinor: orderAmountMinor,
      currency: order?.order_currency,
    };
  }

  async getOrderPayments(providerOrderId: string): Promise<any[]> {
    const payments = await this.request<any[]>(
      `${this.baseUrl}/orders/${providerOrderId}/payments`,
      { method: 'GET', headers: this.pgHeaders() },
    );
    return Array.isArray(payments) ? payments : [];
  }

  // ------------------------------------------------------------------ refunds
  /**
   * Creates a refund against a successful payment.
   *
   * `refundId` must be unique per refund attempt — Cashfree rejects a reused
   * refund id, which is what makes a retried request safe.
   */
  async createRefund(input: CreateRefundInput): Promise<CreateRefundResult> {
    const body = {
      refund_amount: Number((input.amountMinor / 100).toFixed(2)),
      refund_id: input.refundId,
      refund_note: input.note ?? undefined,
    };

    const response = await this.request<any>(
      `${this.baseUrl}/orders/${input.providerOrderId}/refunds`,
      {
        method: 'POST',
        headers: this.pgHeaders(),
        body: JSON.stringify(body),
      },
    );

    const status: string = response?.refund_status ?? '';
    return {
      providerRefundId: String(response?.cf_refund_id ?? response?.refund_id ?? input.refundId),
      status:
        status === 'SUCCESS' ? 'SUCCESSFUL' : status === 'PENDING' ? 'PENDING' : 'FAILED',
    };
  }

  // ------------------------------------------------------------------ payouts

  /**
   * Sends one transfer through Transfers V2.
   *
   * Throws {@link PayoutRejectedError} only when Cashfree definitely refused it.
   * Every other error leaves the outcome unknown, and `transferId` must then be
   * looked up with {@link getPayout} before the money is touched again.
   */
  private async sendTransfer(input: {
    transferId: string;
    amount: number;
    currency: string;
    mode?: 'banktransfer' | 'upi';
    beneficiary: Record<string, unknown>;
  }): Promise<{ status: 'PROCESSING' | 'COMPLETED' | 'FAILED'; referenceId: string; reason?: string }> {
    if (!this.payoutClientId || !this.payoutClientSecret) {
      if (this.configService.get<string>('CASHFREE_ENVIRONMENT', 'sandbox') !== 'sandbox') {
        throw new PayoutRejectedError('Withdrawals are not available yet. Please try again later.');
      }
      this.logger.warn(`No sandbox payout keys: simulating a successful transfer ${input.transferId}`);
      return { status: 'COMPLETED', referenceId: `cf_sim_payout_${input.transferId}` };
    }

    let response: any;
    try {
      response = await this.request<any>(`${this.payoutBaseUrl}/transfers`, {
        method: 'POST',
        headers: this.payoutHeaders(),
        body: JSON.stringify({
          transfer_id: input.transferId,
          transfer_amount: input.amount,
          transfer_currency: input.currency,
          ...(input.mode ? { transfer_mode: input.mode } : {}),
          transfer_remarks: 'Zerify withdrawal',
          beneficiary_details: input.beneficiary,
        }),
      });
    } catch (err) {
      if (
        err instanceof CashfreeRequestError &&
        REFUSED_HTTP_STATUSES.has(err.providerStatus) &&
        err.providerCode &&
        !/duplicate|already/i.test(`${err.providerCode} ${err.message}`)
      ) {
        throw new PayoutRejectedError(err.message);
      }
      throw err;
    }

    // Cashfree answers 200 for failed and rejected transfers too.
    return {
      status: normalizeTransferStatus(response?.status, response?.status_code),
      referenceId: String(response?.cf_transfer_id ?? input.transferId),
      reason: response?.status_description ?? undefined,
    };
  }

  private payoutHeaders(): Record<string, string> {
    return {
      'x-client-id': this.payoutClientId,
      'x-client-secret': this.payoutClientSecret,
      'x-api-version': PAYOUT_API_VERSION,
      'Content-Type': 'application/json',
    };
  }

  /** `payoutId` is sent as the transfer id: letters, digits and underscores, at most 40. */
  async createPayout(input: CreatePayoutInput): Promise<CreatePayoutResult> {
    const result = await this.sendTransfer({
      transferId: input.payoutId,
      amount: Number((input.amountMinor / 100).toFixed(2)),
      currency: input.currency,
      // Provider-side beneficiary reference; never a raw bank credential.
      beneficiary: { beneficiary_id: input.beneficiaryReference },
    });
    return {
      providerPayoutId: input.payoutId,
      status: result.status,
      failureReason: result.reason,
    };
  }

  /** Looks a transfer up by the id Zerify gave it. */
  async getPayout(transferId: string): Promise<PayoutStatusResult> {
    let response: any;
    try {
      response = await this.request<any>(
        `${this.payoutBaseUrl}/transfers?transfer_id=${encodeURIComponent(transferId)}`,
        { method: 'GET', headers: this.payoutHeaders() },
      );
    } catch (err) {
      // The code matters: a plain 404 could be a wrong address, not a missing transfer.
      if (
        err instanceof CashfreeRequestError &&
        err.providerStatus === 404 &&
        err.providerCode === 'transfer_id_not_found'
      ) {
        return { providerPayoutId: transferId, status: 'NOT_FOUND' };
      }
      throw err;
    }

    return {
      providerPayoutId: transferId,
      status: normalizeTransferStatus(response?.status, response?.status_code),
      failureCode: response?.status_code ?? undefined,
      failureReason: response?.status_description ?? undefined,
    };
  }

  /** Transfers a withdrawal to a bank account or UPI ID. Error rules: see {@link sendTransfer}. */
  async directPayoutTransfer(input: {
    transferId: string;
    amount: number;
    transferMode: 'banktransfer' | 'upi';
    beneficiaryName: string;
    beneficiaryPhone?: string;
    beneficiaryEmail?: string;
    accountNumber?: string;
    ifsc?: string;
    vpa?: string;
  }): Promise<{ status: 'PROCESSING' | 'COMPLETED' | 'FAILED'; referenceId: string; reason?: string }> {
    // Cashfree accepts only letters and spaces here.
    const name = input.beneficiaryName
      .normalize('NFKD')
      .replace(/[^A-Za-z]+/g, ' ')
      .trim()
      .slice(0, 100);
    const phone = input.beneficiaryPhone?.replace(/\D/g, '').slice(-10);
    const contact = {
      ...(input.beneficiaryEmail ? { beneficiary_email: input.beneficiaryEmail } : {}),
      ...(phone?.length === 10 ? { beneficiary_phone: phone } : {}),
    };

    return this.sendTransfer({
      transferId: input.transferId,
      amount: input.amount,
      currency: 'INR',
      mode: input.transferMode,
      beneficiary: {
        beneficiary_name: name || 'Zerify User',
        beneficiary_instrument_details:
          input.transferMode === 'upi'
            ? { vpa: input.vpa }
            : { bank_account_number: input.accountNumber, bank_ifsc: input.ifsc },
        ...(Object.keys(contact).length ? { beneficiary_contact_details: contact } : {}),
      },
    });
  }

  // ------------------------------------------------------------------ webhooks

  /**
   * Verifies a webhook's authenticity using the shared secret.
   *
   * Cashfree signs `x-webhook-timestamp` concatenated with the raw request
   * body, base64-encoding the HMAC-SHA256 digest. Verification MUST run over
   * the raw bytes — re-serializing the parsed JSON changes the payload and
   * breaks the digest (TRD §43).
   *
   * The comparison is timing-safe to avoid leaking the expected signature
   * through response timing.
   */
  verifyWebhook(input: VerifyWebhookInput): VerifyWebhookResult {
    const { rawBody, signature, timestamp } = input;

    const secrets = this.webhookSecrets;
    if (!secrets.length) {
      this.logger.error('No Cashfree webhook secret is configured; rejecting webhook');
      return { valid: false };
    }
    if (!signature || !timestamp) {
      this.logger.warn('Webhook missing signature or timestamp header; rejecting');
      return { valid: false };
    }

    const received = Buffer.from(signature, 'utf8');
    const matches = secrets.some((secret) => {
      const expected = Buffer.from(
        crypto.createHmac('sha256', secret).update(timestamp + rawBody).digest('base64'),
        'utf8',
      );
      // Length check first: timingSafeEqual throws on mismatched lengths.
      return expected.length === received.length && crypto.timingSafeEqual(expected, received);
    });
    if (!matches) {
      this.logger.warn('Webhook signature mismatch; rejecting');
      return { valid: false };
    }

    let parsed: any;
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      this.logger.error('Webhook signature valid but body is not valid JSON');
      return { valid: false };
    }

    const eventType: string = parsed?.type ?? parsed?.event ?? '';
    // Cashfree's payload carries the semantic event; providerEventId must be
    // stable across redeliveries of the same event so dedup works.
    const providerEventId: string = String(
      parsed?.data?.order?.order_id ??
        parsed?.data?.refund?.refund_id ??
        parsed?.data?.transfer?.referenceId ??
        parsed?.data?.transfer_id ??
        parsed?.id ??
        `${parsed?.type ?? 'event'}_${JSON.stringify(parsed?.data ?? {}).length}`,
    );

    return {
      valid: true,
      event: {
        eventType,
        providerEventId,
        data: (parsed?.data ?? {}) as Record<string, unknown>,
      },
    };
  }
}
