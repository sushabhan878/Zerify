import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { PayoutStatus, WalletTransactionStatus, WalletTransactionType } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { PayoutService } from './payout.service';
import { CashfreePaymentProvider } from './providers/cashfree/cashfree.provider';
import { WalletService } from './wallet.service';

const MINUTE_MS = 60_000;
/** Leaves the request that created a transfer time to finish. */
const MIN_AGE_MS = 2 * MINUTE_MS;
/** After this long, a transfer Cashfree has never heard of was never accepted. */
const NOT_FOUND_AGE_MS = 30 * MINUTE_MS;
const BATCH_SIZE = 50;

/**
 * Settles transfers whose outcome was unclear when they were sent, by asking
 * Cashfree. This is what finishes a withdrawal after a timeout or a lost webhook.
 */
@Injectable()
export class PayoutReconciliationService {
  private readonly logger = new Logger(PayoutReconciliationService.name);
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly provider: CashfreePaymentProvider,
    private readonly payoutService: PayoutService,
    private readonly walletService: WalletService,
  ) {}

  @Interval(5 * MINUTE_MS)
  async reconcile(now = new Date()): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const before = new Date(now.getTime() - MIN_AGE_MS);
      const payouts = await this.prisma.zerifyPayout.findMany({
        where: {
          status: { in: [PayoutStatus.PENDING, PayoutStatus.PROCESSING] },
          providerPayoutId: { not: null },
          lastAttemptAt: { lt: before },
        },
        orderBy: { createdAt: 'asc' },
        take: BATCH_SIZE,
      });
      const withdrawals = await this.prisma.walletTransaction.findMany({
        where: {
          id: { startsWith: 'wd_' },
          type: WalletTransactionType.ADJUSTMENT,
          status: WalletTransactionStatus.PENDING,
          createdAt: { lt: before },
        },
        orderBy: { createdAt: 'asc' },
        take: BATCH_SIZE,
      });

      for (const payout of payouts) {
        await this.settle(payout.providerPayoutId!, payout.lastAttemptAt!, now, (outcome) =>
          this.payoutService.applyPayoutStatus(payout.id, PayoutStatus[outcome]),
        );
      }
      for (const withdrawal of withdrawals) {
        await this.settle(withdrawal.id, withdrawal.createdAt, now, (outcome) =>
          this.walletService.settleBrandWithdrawal(withdrawal.id, outcome),
        );
      }
    } catch (error) {
      this.logger.error(`Payout check failed: ${(error as Error).message}`);
    } finally {
      this.running = false;
    }
  }

  private async settle(
    transferId: string,
    sentAt: Date,
    now: Date,
    apply: (outcome: 'COMPLETED' | 'FAILED') => Promise<unknown>,
  ) {
    try {
      const { status } = await this.provider.getPayout(transferId);
      if (status === 'COMPLETED' || status === 'FAILED') {
        await apply(status);
      } else if (status === 'NOT_FOUND' && now.getTime() - sentAt.getTime() > NOT_FOUND_AGE_MS) {
        this.logger.warn(`Cashfree never received transfer ${transferId}; returning the money`);
        await apply('FAILED');
      }
    } catch (error) {
      this.logger.warn(`Could not check transfer ${transferId}: ${(error as Error).message}`);
    }
  }
}
