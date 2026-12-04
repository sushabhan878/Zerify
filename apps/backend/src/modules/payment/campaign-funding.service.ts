import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Campaign, CampaignParticipant, FinancialAccountType, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { FeeEngine } from './fee-engine.service';
import { LedgerService } from './ledger.service';
import { fromMinor, toMinor } from './money.util';

type FundingCampaign = Pick<Campaign, 'id' | 'budgetCurrency'>;
type FundingParticipant = Pick<CampaignParticipant, 'id' | 'agreedAmount' | 'agreedCurrency' | 'allocationStatus'>;

export async function unreservedCampaignFunds(
  ledger: LedgerService,
  tx: Prisma.TransactionClient,
  campaignId: string,
  currency: string,
  committed: bigint,
) {
  const [balance, pendingRefunds] = await Promise.all([
    ledger.getBalance({ ownerType: 'CAMPAIGN', ownerId: campaignId, accountType: FinancialAccountType.CAMPAIGN_FUNDS, currency }, tx),
    tx.zerifyRefund.aggregate({
      where: { payment: { campaignId }, currency, status: { in: ['PENDING', 'PROCESSING'] } },
      _sum: { amountMinor: true },
    }),
  ]);
  return balance - committed - (pendingRefunds._sum.amountMinor ?? 0n);
}

@Injectable()
export class CampaignFundingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fees: FeeEngine,
    private readonly ledger: LedgerService,
  ) {}

  /** Calculations preserve the agreed creator fee after the existing fee plan. */
  breakdownForParticipant(participant: FundingParticipant, currency: string, planId?: string) {
    if (participant.agreedCurrency?.toUpperCase() !== currency) {
      throw new ConflictException(`The agreed fee must use the campaign funding currency (${currency}).`);
    }
    const agreedMinor = BigInt(toMinor(participant.agreedAmount, currency));
    let breakdown = this.fees.calculate({ baseAmountMinor: agreedMinor, currency, planId });
    while (breakdown.influencerPayableMinor < agreedMinor) {
      breakdown = this.fees.calculate({
        baseAmountMinor: breakdown.baseAmountMinor + agreedMinor - breakdown.influencerPayableMinor,
        currency, planId,
      });
    }
    return breakdown;
  }

  async getStartQuote(id: string) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM campaigns WHERE id = ${id} FOR UPDATE`;
      const campaign = await tx.campaign.findUnique({ where: { id } });
      if (!campaign) throw new NotFoundException('Campaign not found');
      const participants = await tx.campaignParticipant.findMany({ where: { campaignId: id, status: 'CONFIRMED' } });
      const quote = await this.fundingQuote(tx, campaign, participants);
      const toAmount = (value: bigint) => Number(fromMinor(Number(value), quote.currency));
      return {
        currency: quote.currency,
        participantCount: participants.length,
        reservationAmount: toAmount(quote.required),
        shortfallAmount: toAmount(quote.required > quote.available ? quote.required - quote.available : 0n),
      };
    }, { maxWait: 15000, timeout: 30000 });
  }

  /** Caller holds the campaign row lock and activates participants in the same transaction. */
  async reserveForStart(tx: Prisma.TransactionClient, campaign: FundingCampaign, participants: FundingParticipant[]) {
    const quote = await this.fundingQuote(tx, campaign, participants);
    if (!quote.required) return;
    if (quote.available < quote.required) {
      const shortfall = fromMinor(Number(quote.required - quote.available), quote.currency);
      throw new ConflictException(`Add ${quote.currency} ${shortfall} to campaign funding before starting paid work.`);
    }
    await tx.campaignFinance.update({
      where: { campaignId: campaign.id },
      data: { committedAmountMinor: { increment: quote.required } },
    });
    await tx.campaignParticipant.updateMany({
      where: { id: { in: quote.participantIds } },
      data: { allocationStatus: 'ALLOCATED' },
    });
  }

  private async fundingQuote(tx: Prisma.TransactionClient, campaign: FundingCampaign, participants: FundingParticipant[]) {
    const paid = participants.filter((participant) =>
      Number(participant.agreedAmount) > 0 && !['ALLOCATED', 'RELEASED'].includes(participant.allocationStatus),
    );
    const currency = (campaign.budgetCurrency || 'INR').toUpperCase();
    if (!paid.length) return { currency: 'INR', required: 0n, available: 0n, participantIds: [] };
    if (currency !== 'INR') throw new BadRequestException('Zerify campaign funding currently supports INR.');

    const finance = await tx.campaignFinance.findUnique({ where: { campaignId: campaign.id } });
    const required = paid.reduce((amount, participant) => (
      amount + this.breakdownForParticipant(participant, currency, finance?.feePlanId ?? undefined).baseAmountMinor
    ), 0n);
    let available = 0n;
    if (finance?.isFunded && finance.currency === currency) {
      const balance = await unreservedCampaignFunds(this.ledger, tx, campaign.id, currency, finance.committedAmountMinor);
      available = balance > 0n ? balance : 0n;
    }
    return { currency, required, available, participantIds: paid.map((participant) => participant.id) };
  }
}
