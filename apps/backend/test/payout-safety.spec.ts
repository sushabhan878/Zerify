import * as crypto from 'crypto';
import { PaymentStatus, PayoutStatus } from '@prisma/client';
import { LedgerService } from '../src/modules/payment/ledger.service';
import { PayoutRejectedError } from '../src/modules/payment/payment-provider.interface';
import { PaymentService } from '../src/modules/payment/payment.service';
import { PayoutReconciliationService } from '../src/modules/payment/payout-reconciliation.service';
import { PayoutService } from '../src/modules/payment/payout.service';
import { CashfreePaymentProvider } from '../src/modules/payment/providers/cashfree/cashfree.provider';
import { WalletService } from '../src/modules/payment/wallet.service';
import { WebhookService } from '../src/modules/payment/webhook.service';

const config = (values: Record<string, string>) =>
  ({ get: (key: string, fallback?: string) => values[key] ?? fallback }) as any;

const LIVE = {
  CASHFREE_ENVIRONMENT: 'production',
  CASHFREE_CLIENT_SECRET: 'pg-secret',
  CASHFREE_PAYOUT_CLIENT_ID: 'payout-id',
  CASHFREE_PAYOUT_CLIENT_SECRET: 'payout-secret',
};
const TRANSFER = {
  transferId: 'wd_1',
  amount: 500,
  transferMode: 'upi' as const,
  beneficiaryName: 'Asha & Co. 2',
  vpa: 'asha@okbank',
};

describe('Cashfree transfers', () => {
  let fetchMock: jest.SpyInstance;
  const answer = (status: number, body: unknown) =>
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));

  beforeEach(() => {
    fetchMock = jest.spyOn(global, 'fetch').mockRejectedValue(new Error('unexpected request'));
  });
  afterEach(() => fetchMock.mockRestore());

  it('sends a Transfers V2 request with the payout keys', async () => {
    answer(200, { status: 'RECEIVED', cf_transfer_id: 77 });
    const result = await new CashfreePaymentProvider(config(LIVE)).directPayoutTransfer(TRANSFER);

    expect(result).toMatchObject({ status: 'PROCESSING', referenceId: '77' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.cashfree.com/payout/transfers');
    expect(init.headers).toMatchObject({
      'x-client-id': 'payout-id',
      'x-client-secret': 'payout-secret',
      'x-api-version': '2024-01-01',
    });
    expect(JSON.parse(init.body)).toEqual({
      transfer_id: 'wd_1',
      transfer_amount: 500,
      transfer_currency: 'INR',
      transfer_mode: 'upi',
      transfer_remarks: 'Zerify withdrawal',
      beneficiary_details: {
        beneficiary_name: 'Asha Co',
        beneficiary_instrument_details: { vpa: 'asha@okbank' },
      },
    });
  });

  it.each([
    ['SUCCESS', 'COMPLETED', 'COMPLETED'],
    ['SUCCESS', 'SENT_TO_BENEFICIARY', 'PROCESSING'],
    ['REJECTED', 'INSUFFICIENT_BALANCE', 'FAILED'],
    ['REJECTED', 'DUPLICATE_TRANSFER', 'PROCESSING'],
    ['REVERSED', 'RETURNED_FROM_BENEFICIARY', 'FAILED'],
    ['SOMETHING_NEW', undefined, 'PROCESSING'],
  ])('reads %s / %s as %s', async (status, status_code, expected) => {
    answer(200, { status, status_code });
    const result = await new CashfreePaymentProvider(config(LIVE)).directPayoutTransfer(TRANSFER);
    expect(result.status).toBe(expected);
  });

  it.each([
    [400, { code: 'bank_ifsc_invalid', message: 'bad ifsc' }, true],
    [403, { code: 'apis_not_enabled', message: 'not enabled' }, true],
    [400, { code: 'transfer_id_invalid', message: 'Transfer id already exists' }, false],
    [403, 'blocked by a proxy', false],
    [409, { code: 'conflict', message: 'conflict' }, false],
    [500, { code: 'internal_server_error', message: 'oops' }, false],
  ])('treats HTTP %i %j as refused: %s', async (status, body, refused) => {
    answer(status, body);
    const error = await new CashfreePaymentProvider(config(LIVE))
      .directPayoutTransfer(TRANSFER)
      .catch((e) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error instanceof PayoutRejectedError).toBe(refused);
  });

  it('never simulates a live transfer when the payout keys are missing', async () => {
    const provider = new CashfreePaymentProvider(config({ CASHFREE_ENVIRONMENT: 'production' }));
    await expect(provider.directPayoutTransfer(TRANSFER)).rejects.toBeInstanceOf(PayoutRejectedError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports a transfer as missing only on the exact error code', async () => {
    const provider = new CashfreePaymentProvider(config(LIVE));
    answer(404, { code: 'transfer_id_not_found', message: 'transfer_id does not exist' });
    await expect(provider.getPayout('wd_1')).resolves.toMatchObject({ status: 'NOT_FOUND' });
    answer(404, 'Not Found');
    await expect(provider.getPayout('wd_1')).rejects.toThrow('404');
  });

  it('does not count a payment as paid when its order cannot be read', async () => {
    const provider = new CashfreePaymentProvider(config({ CASHFREE_ENVIRONMENT: 'sandbox' }));
    answer(500, { message: 'down' });
    await expect(provider.getOrder('order-1')).rejects.toThrow('500');
  });

  it('accepts payout webhooks signed with the payout secret', () => {
    const rawBody = JSON.stringify({ type: 'TRANSFER_SUCCESS', data: { transfer_id: 'wd_1' } });
    const sign = (secret: string) =>
      crypto.createHmac('sha256', secret).update(`1${rawBody}`).digest('base64');
    const provider = new CashfreePaymentProvider(config(LIVE));
    const verify = (secret: string) =>
      provider.verifyWebhook({ rawBody, timestamp: '1', signature: sign(secret) }).valid;
    expect([verify('payout-secret'), verify('pg-secret'), verify('other')]).toEqual([true, true, false]);
  });
});

describe('brand withdrawals', () => {
  function setup(transfer: jest.Mock) {
    const row: any = {};
    const wallet = { id: 'w1', currency: 'INR', balancePaise: 100000n };
    const tx = {
      $queryRaw: jest.fn(),
      brandWallet: {
        findUnique: jest.fn(async () => wallet),
        findUniqueOrThrow: jest.fn(async () => wallet),
        update: jest.fn(async ({ data: { balancePaise: change } }) => {
          wallet.balancePaise += BigInt(change.increment ?? 0) - BigInt(change.decrement ?? 0);
          return { ...wallet };
        }),
      },
      walletTransaction: {
        create: jest.fn(async ({ data }) => Object.assign(row, data)),
        findUnique: jest.fn(async ({ where }) => (where.id === row.id ? { ...row } : null)),
        updateMany: jest.fn(async ({ where, data }) => {
          if (where.id !== row.id || where.status !== row.status) return { count: 0 };
          Object.assign(row, data);
          return { count: 1 };
        }),
      },
    };
    const prisma = {
      user: { findUnique: jest.fn().mockResolvedValue({ role: 'BRAND' }) },
      brandProfile: { findUnique: jest.fn().mockResolvedValue({ id: 'b1', user: {} }) },
      $transaction: jest.fn((run: (client: typeof tx) => unknown) => run(tx)),
    };
    const service = new WalletService(
      prisma as any,
      { directPayoutTransfer: transfer } as any,
      {} as any,
      {} as any,
    );
    const withdraw = () =>
      service.withdrawMoney('u1', { amount: 500, payoutMethod: 'upi', upiId: 'brand@okbank' });
    return { service, withdraw, wallet, row };
  }

  it('keeps the money reserved when the outcome is unknown', async () => {
    const t = setup(jest.fn().mockRejectedValue(new Error('Cashfree request timed out')));
    await expect(t.withdraw()).resolves.toMatchObject({ status: 'PROCESSING' });
    expect(t.wallet.balancePaise).toBe(50000n);
    expect(t.row.status).toBe('PENDING');
  });

  it.each([
    ['a refusal', jest.fn().mockRejectedValue(new PayoutRejectedError('Invalid UPI ID'))],
    ['a failed transfer', jest.fn().mockResolvedValue({ status: 'FAILED', reason: 'Invalid UPI ID' })],
  ])('returns the money after %s', async (_name, transfer) => {
    const t = setup(transfer);
    await expect(t.withdraw()).rejects.toThrow('Invalid UPI ID');
    expect(t.wallet.balancePaise).toBe(100000n);
    expect(t.row.status).toBe('FAILED');
  });

  it('returns the money once, however often the failure is reported', async () => {
    const t = setup(jest.fn().mockResolvedValue({ status: 'PROCESSING', referenceId: '1' }));
    const { transferId } = await t.withdraw();
    expect(transferId).toMatch(/^\w{1,40}$/);
    await t.service.settleBrandWithdrawal(transferId, 'FAILED');
    await t.service.settleBrandWithdrawal(transferId, 'FAILED');
    await t.service.settleBrandWithdrawal(transferId, 'COMPLETED');
    expect(t.wallet.balancePaise).toBe(100000n);
    expect(t.row.status).toBe('FAILED');
  });

  it('settles through the payout webhook', async () => {
    const walletService = { settleBrandWithdrawal: jest.fn() };
    const service = new WebhookService(
      { findPayoutByProviderPayoutId: jest.fn().mockResolvedValue(null) } as any,
      {} as any, {} as any, {} as any, walletService as any, {} as any, {} as any, {} as any,
    );
    await (service as any).dispatch({
      eventType: 'TRANSFER_REJECTED',
      payload: { data: { transfer_id: 'wd_1', status: 'REJECTED', status_code: 'BENE_NOT_EXIST' } },
    });
    expect(walletService.settleBrandWithdrawal).toHaveBeenCalledWith('wd_1', 'FAILED');
  });
});

describe('creator payouts', () => {
  function setup(createPayout: jest.Mock, start: Record<string, unknown> = {}) {
    const payout: any = {
      id: '0b0e4c1e-aaaa-bbbb-cccc-1234567890ab',
      influencerProfileId: 'inf-1',
      beneficiaryId: 'ben-1',
      provider: 'CASHFREE',
      amountMinor: 45000n,
      tdsAmountMinor: 5000n,
      grossAmountMinor: 50000n,
      currency: 'INR',
      status: PayoutStatus.PENDING,
      attempts: 0,
      ...start,
    };
    const repository = {
      runInTransaction: jest.fn((run) => run({})),
      lockPayoutRow: jest.fn(),
      lockInfluencerRow: jest.fn(),
      findPayoutById: jest.fn(async () => ({ ...payout })),
      findBeneficiaryById: jest.fn().mockResolvedValue({ providerBeneficiaryId: 'cf-1' }),
      updatePayout: jest.fn(async (_id, data) => ({ ...Object.assign(payout, data) })),
    };
    const ledger = {
      getBalance: jest.fn().mockResolvedValue(50000n),
      recordPayoutInitiated: jest.fn(),
      recordPayoutFailed: jest.fn(),
    };
    const service = new PayoutService(
      repository as any, ledger as any, { record: jest.fn() } as any,
      { getProvider: () => ({ createPayout }) } as any, {} as any,
    );
    return { service, payout, ledger };
  }

  it('leaves a payout in progress, with its transfer id saved, when the outcome is unknown', async () => {
    const createPayout = jest.fn().mockRejectedValue(new Error('timed out'));
    const t = setup(createPayout);
    await (t.service as any).dispatch(t.payout.id);
    expect(t.payout.status).toBe(PayoutStatus.PROCESSING);
    expect(t.payout.providerPayoutId).toBe(createPayout.mock.calls[0][0].payoutId);
    expect(t.payout.providerPayoutId).toMatch(/^\w{1,40}$/);
    expect(t.ledger.recordPayoutFailed).not.toHaveBeenCalled();
  });

  it('takes the money out of the balance again before a retry', async () => {
    const createPayout = jest.fn().mockResolvedValue({ status: 'PROCESSING' });
    const t = setup(createPayout, { status: PayoutStatus.FAILED, attempts: 1 });
    await t.service.retryPayout(t.payout.id);
    expect(t.ledger.recordPayoutInitiated.mock.calls[0][0]).toMatchObject({ attempt: 2 });
    expect(createPayout.mock.calls[0][0].payoutId).toMatch(/_2$/);

    const empty = setup(createPayout, { status: PayoutStatus.FAILED, attempts: 1 });
    empty.ledger.getBalance.mockResolvedValue(100n);
    await expect(empty.service.retryPayout('x')).rejects.toThrow('exceeds');
    expect(createPayout).toHaveBeenCalledTimes(1);
  });

  it('returns the platform fee with a failed withdrawal', async () => {
    const t = setup(jest.fn(), {
      status: PayoutStatus.PROCESSING, attempts: 1,
      amountMinor: 46500n, tdsAmountMinor: 0n, grossAmountMinor: 50000n,
    });
    await t.service.applyPayoutStatus('x', PayoutStatus.FAILED);
    const reversal = t.ledger.recordPayoutFailed.mock.calls[0][0];
    expect(reversal).toMatchObject({ netAmountMinor: 46500n, feeAmountMinor: 3500n });

    const ledger = new LedgerService({} as any);
    const post = jest.spyOn(ledger, 'postTransaction').mockResolvedValue({} as any);
    await ledger.recordPayoutFailed(reversal);
    const { legs } = post.mock.calls[0][0];
    const total = (direction: string) =>
      legs.filter((l) => l.direction === direction).reduce((sum, l) => sum + l.amountMinor, 0n);
    expect([total('CREDIT'), total('DEBIT')]).toEqual([50000n, 50000n]);
  });
});

describe('payout status checks', () => {
  const now = new Date('2026-12-26T12:00:00Z');
  const run = async (status: string, minutesAgo: number) => {
    const sentAt = new Date(now.getTime() - minutesAgo * 60_000);
    const applyPayoutStatus = jest.fn();
    const settleBrandWithdrawal = jest.fn();
    const service = new PayoutReconciliationService(
      {
        zerifyPayout: {
          findMany: async () => [{ id: 'po-1', providerPayoutId: 'wd_a', lastAttemptAt: sentAt }],
        },
        walletTransaction: { findMany: async () => [{ id: 'wd_b', createdAt: sentAt }] },
      } as any,
      { getPayout: async () => ({ status }) } as any,
      { applyPayoutStatus } as any,
      { settleBrandWithdrawal } as any,
    );
    await service.reconcile(now);
    return [applyPayoutStatus.mock.calls, settleBrandWithdrawal.mock.calls];
  };

  it.each([
    ['COMPLETED', 5, 'COMPLETED'],
    ['FAILED', 5, 'FAILED'],
    ['NOT_FOUND', 31, 'FAILED'],
  ])('settles %s after %i minutes as %s', async (status, minutes, expected) => {
    expect(await run(status, minutes)).toEqual([[['po-1', expected]], [['wd_b', expected]]]);
  });

  it.each([['PROCESSING', 600], ['NOT_FOUND', 5]])('leaves %s alone after %i minutes', async (status, minutes) => {
    expect(await run(status, minutes)).toEqual([[], []]);
  });
});

describe('payments retried at the provider', () => {
  it.each([PaymentStatus.FAILED, PaymentStatus.CANCELLED])('books a confirmed success after %s', async (status) => {
    const updatePayment = jest.fn(async (id, data) => ({ id, ...data }));
    const service = new PaymentService(
      {
        runInTransaction: (run: any) => run({}),
        lockPaymentRow: jest.fn(),
        findPaymentById: async () => ({ id: 'p1', status, amountMinor: 50000n }),
        updatePayment,
      } as any,
      {} as any, {} as any, {} as any, { record: jest.fn() } as any, {} as any,
    );
    await service.applyProviderStatus('p1', {
      providerOrderId: 'p1', status: 'SUCCESSFUL', amountMinor: 50000,
    });
    expect(updatePayment.mock.calls[0][1]).toMatchObject({ status: 'SUCCESSFUL' });
  });
});
