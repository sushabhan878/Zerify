import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { WalletService } from '../src/modules/payment/wallet.service';
import { CashfreePaymentProvider } from '../src/modules/payment/providers/cashfree/cashfree.provider';
import { AddMoneyDto } from '../src/modules/payment/dto/add-money.dto';

describe('wallet safety', () => {
  it('rejects non-INR deposits, because the wallet balance is in paise', async () => {
    const errors = await validate(plainToInstance(AddMoneyDto, { amount: 100, currency: 'IDR' }));
    expect(errors.map((e) => e.property)).toContain('currency');
  });

  it('refunds the wallet when the provider reports a failed withdrawal', async () => {
    const tx = {
      $queryRaw: jest.fn(),
      brandWallet: {
        findUnique: jest.fn().mockResolvedValue({ id: 'w1', currency: 'INR' }),
        findUniqueOrThrow: jest.fn().mockResolvedValue({ balancePaise: 100000n }),
        update: jest.fn().mockResolvedValue({ balancePaise: 50000n }),
      },
      walletTransaction: {
        create: jest.fn().mockResolvedValue({ id: 't1' }),
        update: jest.fn(),
      },
    };
    const prisma = {
      user: { findUnique: jest.fn().mockResolvedValue({ role: 'BRAND' }) },
      brandProfile: { findUnique: jest.fn().mockResolvedValue({ id: 'b1', user: {} }) },
      $transaction: jest.fn((run: (client: typeof tx) => unknown) => run(tx)),
    };
    const cashfree = {
      directPayoutTransfer: jest.fn().mockResolvedValue({ status: 'FAILED', referenceId: 'r1' }),
    };
    const service = new WalletService(prisma as any, cashfree as any, {} as any, {} as any);

    await expect(
      service.withdrawMoney('u1', { amount: 500, payoutMethod: 'upi', upiId: 'brand@okbank' }),
    ).rejects.toThrow('failed');

    expect(tx.brandWallet.update).toHaveBeenLastCalledWith({
      where: { id: 'w1' },
      data: { balancePaise: { increment: 50000n } },
    });
    expect(tx.walletTransaction.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'FAILED' }) }),
    );
  });

  it.each([
    [{ status: 'PENDING' }, 'PENDING'],
    [{ status: 'ERROR', message: 'Invalid beneficiary' }, 'PENDING'],
    [{ status: 'SUCCESS', data: { referenceId: 'r1' } }, 'SUCCESS'],
    [{ data: { status: 'FAILED' } }, 'FAILED'],
  ])('maps the payout response %j to %s', async (response, expected) => {
    const transfer = CashfreePaymentProvider.prototype.directPayoutTransfer;
    const provider = {
      configService: { get: () => 'production' },
      payoutHeaders: async () => ({}),
      request: async () => response,
    };
    const result = await transfer.call(provider, {
      transferId: 't1',
      amount: 100,
      transferMode: 'upi',
      beneficiaryName: 'Test',
    });
    expect(result.status).toBe(expected);
  });
});
