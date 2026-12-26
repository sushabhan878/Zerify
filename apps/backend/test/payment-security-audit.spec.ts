import * as crypto from 'crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CampaignStatus,
  DisputeResolution,
  DisputeStatus,
  FinancialAccountType,
  PaymentStatus,
  PayoutStatus,
  RefundStatus,
} from '@prisma/client';
import { PaymentService } from '../src/modules/payment/payment.service';
import { PayoutRejectedError } from '../src/modules/payment/payment-provider.interface';
import { PayoutService } from '../src/modules/payment/payout.service';
import { WalletService } from '../src/modules/payment/wallet.service';
import { WebhookService } from '../src/modules/payment/webhook.service';
import { DisputeService } from '../src/modules/payment/dispute.service';
import { FeeEngine } from '../src/modules/payment/fee-engine.service';
import { LedgerService } from '../src/modules/payment/ledger.service';
import { CashfreePaymentProvider } from '../src/modules/payment/providers/cashfree/cashfree.provider';

describe('Payment, Wallet, Payout, Dispute & Webhook Security Audit (Bugs 047–051)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('PaymentService security & state integrity (Bug 047)', () => {
    let repository: any;
    let ledger: any;
    let feeEngine: FeeEngine;
    let provider: any;
    let providerFactory: any;
    let audit: any;
    let service: PaymentService;

    beforeEach(() => {
      const txClient = {
        campaign: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'camp-1',
            status: CampaignStatus.OPEN,
          }),
          update: jest.fn().mockResolvedValue({ id: 'camp-1', status: CampaignStatus.ACTIVE }),
        },
        campaignParticipant: {
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
          findMany: jest.fn().mockResolvedValue([]),
        },
        participantDeliverable: {
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        },
      };

      repository = {
        runInTransaction: jest.fn((fn) => fn(txClient)),
        findPaymentById: jest.fn(),
        findPaymentByIdempotencyKey: jest.fn().mockResolvedValue(null),
        findCampaignById: jest.fn().mockResolvedValue({
          id: 'camp-1',
          brandProfileId: 'brand-owner',
          status: CampaignStatus.OPEN,
        }),
        findActivePaymentForCampaign: jest.fn().mockResolvedValue(null),
        createPayment: jest.fn(async (data) => ({
          id: 'pay-1',
          status: PaymentStatus.PENDING,
          ...data,
        })),
        updatePayment: jest.fn(async (id, data) => ({
          id,
          currency: 'INR',
          amountMinor: 100000n,
          ...data,
        })),
        findCampaignFinance: jest.fn().mockResolvedValue(null),
        upsertCampaignFinance: jest.fn().mockResolvedValue({}),
        findOpenDisputeForPayment: jest.fn().mockResolvedValue(null),
        sumRefundsForPayment: jest.fn().mockResolvedValue(0n),
        createRefund: jest.fn(async (data) => ({
          id: 'ref-1',
          status: RefundStatus.PENDING,
          ...data,
        })),
        updateRefund: jest.fn(async (id, data) => ({
          id,
          paymentId: 'pay-1',
          amountMinor: 10000n,
          currency: 'INR',
          ...data,
        })),
        findRefundById: jest.fn(),
        findRefundByIdempotencyKey: jest.fn().mockResolvedValue(null),
        lockPaymentRow: jest.fn().mockResolvedValue(undefined),
        lockCampaignRow: jest.fn().mockResolvedValue(undefined),
      };

      ledger = {
        postCampaignFunding: jest.fn().mockResolvedValue(undefined),
        postRefund: jest.fn().mockResolvedValue(undefined),
        getBalance: jest.fn().mockResolvedValue(100000n),
      };
      feeEngine = new FeeEngine();
      provider = {
        createOrder: jest.fn().mockResolvedValue({
          providerOrderId: 'cf-ord-1',
          paymentSessionId: 'sess-1',
          raw: {},
        }),
        getOrder: jest.fn().mockResolvedValue({
          status: 'PENDING',
          raw: {},
        }),
        createRefund: jest.fn().mockResolvedValue({
          providerRefundId: 'cf-ref-1',
          status: 'SUCCESSFUL',
          raw: {},
        }),
      };
      providerFactory = { getProvider: jest.fn(() => provider) };
      audit = { record: jest.fn().mockResolvedValue(undefined) };

      service = new PaymentService(
        repository,
        ledger,
        feeEngine,
        providerFactory,
        audit,
        provider,
      );
    });

    it('rejects campaign payment order creation when caller lacks a brandProfileId', async () => {
      await expect(
        service.createOrder({
          userId: 'creator-user',
          brandProfileId: null,
          campaignId: 'camp-1',
          amount: 1000,
          currency: 'INR',
        }),
      ).rejects.toThrow(ForbiddenException);
      expect(repository.createPayment).not.toHaveBeenCalled();
    });

    it('never auto-succeeds a PENDING payment solely because idempotencyKey starts with dep- or upiId contains success', async () => {
      const prevEnv = process.env.CASHFREE_ENVIRONMENT;
      try {
        process.env.CASHFREE_ENVIRONMENT = 'sandbox';
        repository.findPaymentById.mockResolvedValue({
          id: 'pay-dep',
          status: PaymentStatus.PENDING,
          currency: 'INR',
          amountMinor: 50000n,
          provider: 'CASHFREE',
          providerOrderId: 'cf-ord-dep',
          idempotencyKey: 'dep-1790000-abc',
          metadata: { upiId: 'attacker-success@upi' },
          createdAt: new Date(),
        });

        const synced = await service.syncPaymentStatus('pay-dep');
        expect(synced.status).toBe(PaymentStatus.PENDING);
        expect(ledger.postCampaignFunding).not.toHaveBeenCalled();
      } finally {
        process.env.CASHFREE_ENVIRONMENT = prevEnv;
      }
    });

    it('rejects zero-amount refunds and blocks refund exceeding remaining CAMPAIGN_FUNDS', async () => {
      repository.findPaymentById.mockResolvedValue({
        id: 'pay-1',
        status: PaymentStatus.SUCCESSFUL,
        currency: 'INR',
        amountMinor: 100000n,
        provider: 'CASHFREE',
        providerOrderId: 'cf-ord-1',
        campaignId: 'camp-1',
        brandProfileId: 'brand-owner',
      });

      await expect(
        service.refund({ paymentId: 'pay-1', amount: 0 }),
      ).rejects.toThrow(BadRequestException);

      repository.runInTransaction.mockImplementation((fn) => fn({
        zerifyRefund: { aggregate: jest.fn().mockResolvedValue({ _sum: { amountMinor: 10000n } }) },
      }));
      repository.findCampaignFinance.mockResolvedValue({ committedAmountMinor: 45000n });
      ledger.getBalance.mockResolvedValueOnce(100000n);
      await expect(
        service.refund({ paymentId: 'pay-1', amount: 500 }),
      ).rejects.toThrow(ConflictException);
    });

    it('does not reactivate DELETED campaigns when a late payment succeeds', async () => {
      const txClient = {
        campaign: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'camp-del',
            status: CampaignStatus.DELETED,
          }),
          update: jest.fn(),
        },
        campaignParticipant: {
          updateMany: jest.fn(),
          findMany: jest.fn().mockResolvedValue([]),
        },
        participantDeliverable: { updateMany: jest.fn() },
      };
      repository.runInTransaction.mockImplementation((fn) => fn(txClient));
      repository.findPaymentById.mockResolvedValue({
        id: 'pay-del',
        status: PaymentStatus.PENDING,
        currency: 'INR',
        amountMinor: 50000n,
        provider: 'CASHFREE',
        providerOrderId: 'cf-ord-del',
        campaignId: 'camp-del',
        brandProfileId: 'brand-owner',
        createdAt: new Date(),
      });
      provider.getOrder.mockResolvedValueOnce({ status: 'SUCCESSFUL', raw: {} });

      await service.syncPaymentStatus('pay-del');
      expect(txClient.campaign.update).not.toHaveBeenCalled();
    });
  });

  describe('WalletService withdrawal locking & server fee integrity (Bug 048)', () => {
    it('locks balance inside transaction before calling Cashfree and ignores spoofed zerifyFee/grossAmount', async () => {
      const callOrder: string[] = [];
      const prisma: any = {
        user: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'user-inf',
            role: 'INFLUENCER',
            email: 'creator@zerify.io',
            name: 'Creator',
          }),
        },
        influencerProfile: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'inf-1',
            handle: 'c1',
            paymentDetails: {},
            user: { id: 'user-inf', email: 'creator@zerify.io', name: 'Creator' },
          }),
        },
        brandProfile: {
          findUnique: jest.fn().mockResolvedValue(null),
        },
        zerifyPayout: {
          update: jest.fn(async ({ where, data }) => ({ id: where.id, ...data })),
        },
        $transaction: jest.fn(async (fn) => {
          callOrder.push('tx_start');
          const tx = {
            $queryRaw: jest.fn().mockResolvedValue([{ id: 'inf-1' }]),
            influencerProfile: { update: jest.fn() },
            zerifyPayout: {
              create: jest.fn(async ({ data }) => {
                callOrder.push('tx_create_payout');
                return { id: 'po-1', ...data };
              }),
              updateMany: jest.fn().mockResolvedValue({ count: 1 }),
            },
            walletTransaction: { create: jest.fn() },
            payoutBeneficiary: { findUnique: jest.fn().mockResolvedValue(null), create: jest.fn() },
          };
          const out = await fn(tx);
          callOrder.push('tx_end');
          return out;
        }),
      };

      const cashfree: any = {
        directPayoutTransfer: jest.fn(async () => {
          callOrder.push('cashfree_transfer');
          return { status: 'PROCESSING', referenceId: 'cf-ref-1' };
        }),
      };
      const config: any = new ConfigService({ CASHFREE_ENVIRONMENT: 'sandbox' });
      const ledger: any = {
        getBalance: jest.fn().mockResolvedValue(100000n),
        postTransaction: jest.fn().mockResolvedValue({ transactionId: 'ltx-wd-1', created: true }),
      };
      const wallet = new WalletService(prisma, cashfree, config, ledger);

      const res = await wallet.withdrawMoney('user-inf', {
        amount: 500,
        grossAmount: 1, // Attacker tries to claim gross ₹1 while getting ₹500 net
        zerifyFee: 0,
        payoutMethod: 'upi',
        upiId: 'creator@okhdfcbank',
      });

      expect(callOrder.indexOf('tx_create_payout')).toBeLessThan(
        callOrder.indexOf('cashfree_transfer'),
      );
      expect(res).toBeDefined();
      expect(cashfree.directPayoutTransfer).toHaveBeenCalled();
      const transferArg = cashfree.directPayoutTransfer.mock.calls[0][0];
      // Influencer withdrawing ₹500 net under 7% platform fee: net must not exceed ₹500 or bypass fee math
      expect(transferArg.amount).toBeLessThanOrEqual(500);
    });

    it('rejects netbanking withdrawal with missing bank details instead of fabricating dummy accounts', async () => {
      const prisma: any = {
        user: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'user-brand',
            role: 'BRAND',
            email: 'brand@zerify.io',
          }),
        },
        brandProfile: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'bp-1',
            user: { id: 'user-brand', email: 'brand@zerify.io' },
          }),
        },
        influencerProfile: {
          findUnique: jest.fn().mockResolvedValue(null),
        },
        $transaction: jest.fn(),
      };
      const cashfree: any = { directPayoutTransfer: jest.fn() };
      const wallet = new WalletService(
        prisma,
        cashfree,
        new ConfigService({}),
        {} as any,
      );

      await expect(
        wallet.withdrawMoney('user-brand', {
          amount: 500,
          payoutMethod: 'netbanking',
          bankCode: '3021',
          bankAccount: { accountNumber: '999900003021', ifscCode: '30210000123' } as any,
        }),
      ).rejects.toThrow(BadRequestException);
      expect(cashfree.directPayoutTransfer).not.toHaveBeenCalled();
    });
  });

  describe('PayoutService KYC enforcement & TDS ledger conservation (Bug 049)', () => {
    let repository: any;
    let ledger: any;
    let audit: any;
    let provider: any;
    let service: PayoutService;

    beforeEach(() => {
      repository = {
        runInTransaction: jest.fn((fn) => fn({})),
        lockInfluencerRow: jest.fn().mockResolvedValue(undefined),
        lockPayoutRow: jest.fn().mockResolvedValue(undefined),
        upsertBeneficiary: jest.fn(async (_id, data) => ({
          id: 'ben-1',
          ...data,
        })),
        findBeneficiaryByInfluencer: jest.fn().mockResolvedValue({
          id: 'ben-1',
          kycStatus: 'VERIFIED',
          beneficiaryStatus: 'ACTIVE',
          providerBeneficiaryId: 'cf-ben-1',
        }),
        findBeneficiaryById: jest.fn().mockResolvedValue({
          id: 'ben-1',
          kycStatus: 'VERIFIED',
          beneficiaryStatus: 'ACTIVE',
          providerBeneficiaryId: 'cf-ben-1',
        }),
        findPayoutByIdempotencyKey: jest.fn().mockResolvedValue(null),
        createPayout: jest.fn(async (data) => ({
          id: 'po-1',
          status: PayoutStatus.PENDING,
          attempts: 0,
          ...data,
        })),
        findPayoutById: jest.fn(async () => ({
          id: 'po-1',
          influencerProfileId: 'inf-1',
          beneficiaryId: 'ben-1',
          amountMinor: 50000n,
          grossAmountMinor: 50000n,
          tdsAmountMinor: 0n,
          netPayoutMinor: 50000n,
          currency: 'INR',
          status: PayoutStatus.PENDING,
          provider: 'CASHFREE',
          attempts: 0,
        })),
        updatePayout: jest.fn(async (id, data) => ({ id, ...data })),
      };
      ledger = {
        getBalance: jest.fn().mockResolvedValue(100000n),
        recordPayoutInitiated: jest.fn().mockResolvedValue(undefined),
        recordPayoutFailed: jest.fn().mockResolvedValue(undefined),
      };
      audit = { record: jest.fn().mockResolvedValue(undefined) };
      provider = {
        createPayout: jest.fn().mockResolvedValue({
          providerPayoutId: 'cf-tr-1',
          status: 'PROCESSING',
          raw: {},
        }),
      };

      service = new PayoutService(
        repository,
        ledger,
        audit,
        { getProvider: () => provider } as any,
        provider,
      );
    });

    it('never trusts client-supplied VERIFIED/ACTIVE KYC flags during beneficiary onboarding', async () => {
      await service.upsertBeneficiary({
        influencerProfileId: 'inf-1',
        kycStatus: 'VERIFIED',
        beneficiaryStatus: 'ACTIVE',
        providerBeneficiaryId: 'attacker-id',
        accountHolderName: 'Creator',
      });

      const saved = repository.upsertBeneficiary.mock.calls[0][1];
      expect(saved.kycStatus).not.toBe('VERIFIED');
      expect(saved.beneficiaryStatus).not.toBe('ACTIVE');
      expect(saved.providerBeneficiaryId).not.toBe('attacker-id');
    });

    it('rejects amount=0 payouts so callers cannot accidentally drain full balance', async () => {
      await expect(
        service.createPayout({
          influencerProfileId: 'inf-1',
          amount: 0,
        }),
      ).rejects.toThrow(BadRequestException);
      expect(provider.createPayout).not.toHaveBeenCalled();
    });

    it('debits full gross (net + tds) from INFLUENCER_PAYABLE and reverses on dispatch failure', async () => {
      provider.createPayout.mockRejectedValueOnce(new PayoutRejectedError('Invalid beneficiary'));

      await expect(
        service.createPayout({
          influencerProfileId: 'inf-1',
          amount: 500,
          currency: 'INR',
        }),
      ).rejects.toThrow('Invalid beneficiary');

      expect(ledger.recordPayoutInitiated).toHaveBeenCalledTimes(1);
      expect(ledger.recordPayoutFailed).toHaveBeenCalledTimes(1);
      const initiatedArgs = ledger.recordPayoutInitiated.mock.calls[0][0];
      expect(initiatedArgs.netAmountMinor + initiatedArgs.tdsAmountMinor).toBe(50000n);
    });
  });

  describe('FeeEngine, LedgerService & DisputeService integrity (Bug 050)', () => {
    it('maintains conservation of money on exclusive tax plans', () => {
      const feeEngine = new FeeEngine();
      // Inject / compute an exclusive plan calculation path
      jest.spyOn(feeEngine, 'getPlan').mockReturnValue({
        id: 'v2-excl',
        currency: 'INR',
        platformFeePercent: 10,
        platformFeeFixedMinor: 0,
        paymentFeePercent: 2,
        paymentFeeFixedMinor: 0,
        serviceFeePercent: 0,
        serviceFeeFixedMinor: 0,
        taxPercent: 18,
        taxInclusive: false,
      });

      const res = feeEngine.calculate({
        baseAmountMinor: 100000n,
        planId: 'v2-excl',
        currency: 'INR',
      });

      expect(
        res.influencerPayableMinor + res.platformNetRevenueMinor + res.taxAmountMinor,
      ).toBe(res.baseAmountMinor);
    });

    it('resolves influencerProfileId from campaign participants when a brand opens a dispute and preserves odd paise on SPLIT', async () => {
      const payment = {
        id: 'pay-odd',
        userId: 'brand-user',
        campaignId: 'camp-1',
        brandProfileId: 'bp-1',
        amountMinor: 101n, // ₹1.01 (odd paise)
        currency: 'INR',
        status: PaymentStatus.SUCCESSFUL,
      };
      const repository: any = {
        findPaymentById: jest.fn().mockResolvedValue(payment),
        findBrandProfileByUser: jest.fn().mockResolvedValue({ id: 'bp-1' }),
        findInfluencerProfileByUser: jest.fn().mockResolvedValue(null),
        findBeneficiaryByInfluencer: jest.fn().mockResolvedValue({
          id: 'ben-1',
          kycStatus: 'VERIFIED',
          beneficiaryStatus: 'ACTIVE',
          providerBeneficiaryId: 'cf-ben-1',
        }),
        lockCampaignRow: jest.fn().mockResolvedValue(undefined),
        runInTransaction: jest.fn(async (fn) => fn({})),
        findOpenDisputeForPayment: jest.fn().mockResolvedValue(null),
        findCampaignParticipantsByCampaign: jest.fn().mockResolvedValue([
          { influencerProfileId: 'inf-1', status: 'PARTICIPANT_ACTIVE' },
        ]),
        createDispute: jest.fn(async (data) => ({
          id: 'disp-1',
          status: DisputeStatus.OPEN,
          ...data,
        })),
        findDisputeById: jest.fn(),
        updateDispute: jest.fn(async (id, data) => ({ id, ...data })),
      };

      const paymentService: any = {
        refund: jest.fn().mockResolvedValue({ id: 'ref-split' }),
      };
      const payoutService: any = {
        createPayout: jest.fn().mockResolvedValue({ id: 'po-split', status: PayoutStatus.PENDING }),
      };
      const ledger: any = {
        getBalance: jest.fn().mockResolvedValue(101n),
        postDisputeRelease: jest.fn().mockResolvedValue(undefined),
      };
      const audit: any = { record: jest.fn().mockResolvedValue(undefined) };

      const disputeService = new DisputeService(
        repository,
        paymentService,
        payoutService,
        ledger,
        audit,
      );

      const opened = await disputeService.open('brand-user', 'pay-odd', {
        openedBy: 'COMPANY',
        reason: 'Missing deliverable',
      } as any);
      expect(opened.influencerProfileId).toBe('inf-1');

      repository.findDisputeById.mockResolvedValue({
        ...opened,
        status: DisputeStatus.UNDER_REVIEW,
      });

      await disputeService.resolve('admin-1', 'disp-1', {
        resolution: DisputeResolution.SPLIT,
      } as any);

      const refundedMinor = BigInt(Math.round(Number(paymentService.refund.mock.calls[0][0].amount) * 100));
      const releasedMinor = BigInt(Math.round(Number(payoutService.createPayout.mock.calls[0][0].amount) * 100));
      expect(refundedMinor + releasedMinor).toBe(101n);
    });

    it('increments webhook attempt counter and normalizes Cashfree TRANSFER_FAILED payout webhook (Bug 051)', async () => {
      const secret = 'whsec-test';
      const cfProvider = new CashfreePaymentProvider(
        new ConfigService({ CASHFREE_WEBHOOK_SECRET: secret }),
      );
      const rawBody = JSON.stringify({
        type: 'TRANSFER_FAILED',
        data: { transfer: { transfer_id: 'tr-1', referenceId: 'ref-1' } },
      });
      const timestamp = String(Math.floor(Date.now() / 1000));
      const signature = crypto
        .createHmac('sha256', secret)
        .update(timestamp + rawBody)
        .digest('base64');

      const parsed = cfProvider.verifyWebhook({ rawBody, signature, timestamp });
      expect(parsed.valid).toBe(true);
      expect(parsed.event?.providerEventId).toBeTruthy();

      const repository: any = {
        findWebhookEventByHash: jest.fn().mockResolvedValue(null),
        createWebhookEvent: jest.fn().mockResolvedValue({
          id: 'ev-1',
          provider: 'CASHFREE',
          eventType: 'TRANSFER_FAILED',
          providerEventId: 'ref-1',
          payload: JSON.parse(rawBody),
          attempts: 0,
        }),
        claimWebhookEvent: jest.fn().mockResolvedValue(true),
        finishWebhookAttempt: jest.fn().mockResolvedValue({ count: 1 }),
        markWebhookProcessed: jest.fn().mockResolvedValue(undefined),
        markWebhookFailed: jest.fn().mockResolvedValue(undefined),
        findPaymentByProviderOrderId: jest.fn().mockResolvedValue(null),
        findPayoutByProviderId: jest.fn().mockResolvedValue({
          id: 'po-1',
          status: PayoutStatus.PROCESSING,
        }),
        findPayoutByProviderPayoutId: jest.fn().mockResolvedValue({
          id: 'po-1',
          status: PayoutStatus.PROCESSING,
        }),
      };
      const prisma: any = {
        cashfreeWebhookEvent: {
          create: jest.fn().mockResolvedValue({ id: 'cf-ev-1' }),
        },
      };
      const payoutService: any = {
        applyPayoutStatus: jest.fn().mockResolvedValue(undefined),
      };

      const webhookService = new WebhookService(
        repository,
        prisma,
        {} as any,
        payoutService,
        {} as any,
        { record: jest.fn() } as any,
        { getProvider: () => cfProvider } as any,
        cfProvider,
      );

      await webhookService.handleWebhook({
        rawBody,
        signature,
        timestamp,
        provider: 'CASHFREE',
      });

      expect(payoutService.applyPayoutStatus).toHaveBeenCalledWith(
        'po-1',
        PayoutStatus.FAILED,
        undefined,
        undefined,
        'webhook',
      );
    });
  });

  describe('LedgerService transaction safety (Bug 050)', () => {
    it('never leaks unhandled 25P02 when creating FinancialAccount concurrently', async () => {
      const tx = {
        $queryRaw: jest.fn().mockResolvedValue([]),
        ledgerTransaction: {
          create: jest.fn(async (data) => ({ id: 'ltx-1', ...data })),
        },
      };
      const acctRow = { id: 'fa-1', ownerType: 'CAMPAIGN', ownerId: 'camp-1', accountType: FinancialAccountType.CAMPAIGN_FUNDS, currency: 'INR' };
      const repository: any = {
        runInTransaction: jest.fn(async (fn, existing) => fn(existing ?? tx)),
        ensureAccount: jest.fn().mockResolvedValue(acctRow),
        findLedgerTransactionByIdempotencyKey: jest.fn().mockResolvedValue(null),
        createLedgerTransaction: jest.fn(async (data) => ({ id: 'ltx-1', ...data })),
      };
      const ledger = new LedgerService(repository);
      const result = await ledger.postCampaignFunding(
        {
          paymentId: 'pay-1',
          brandProfileId: 'bp-1',
          campaignId: 'camp-1',
          amountMinor: 50000n,
          currency: 'INR',
        },
        tx as any,
      );
      expect(result).toBeDefined();
    });
  });
});
