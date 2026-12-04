import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { FinancialAccountType, Prisma } from '@prisma/client';
import { isDeliverableComplete } from '../campaign/deliverable-rules';
import { CampaignFundingService } from './campaign-funding.service';
import { LedgerService } from './ledger.service';

@Injectable()
export class CampaignSettlementService {
  constructor(
    private readonly funding: CampaignFundingService,
    private readonly ledger: LedgerService,
  ) {}

  /** Caller holds the campaign lock for the completion and ledger updates. */
  async creditCompletedCollaboration(
    tx: Prisma.TransactionClient,
    participantId: string,
    actorId?: string,
    reserveLegacyFunds = false,
  ) {
    const participant = await tx.campaignParticipant.findUnique({
      where: { id: participantId },
      include: { deliverables: true, campaign: { select: { id: true, budgetCurrency: true } } },
    });
    if (!participant) throw new NotFoundException('Collaboration not found');
    if (participant.status !== 'PARTICIPANT_COMPLETED' ||
        !participant.deliverables.length || !participant.deliverables.every(isDeliverableComplete)) {
      throw new BadRequestException('All required deliverables must be approved or verified before crediting payment');
    }
    if (!(participant.agreedAmount > 0) || participant.allocationStatus === 'RELEASED') return { credited: false };

    if (participant.allocationStatus !== 'ALLOCATED') {
      if (!reserveLegacyFunds) return { credited: false };
      await this.funding.assertLegacySettlementCanUseCampaignFunds(tx, participant);
      await this.funding.reserveForStart(tx, participant.campaign, [participant]);
    }

    const finance = await tx.campaignFinance.findUnique({ where: { campaignId: participant.campaignId } });
    if (!finance?.isFunded) throw new ConflictException('The campaign funding record is unavailable');
    const breakdown = this.funding.breakdownForParticipant(participant, finance.currency, finance.feePlanId ?? undefined);
    if (finance.committedAmountMinor < breakdown.baseAmountMinor) {
      throw new ConflictException('The collaboration reservation could not be reconciled');
    }

    const account = { ownerType: 'CAMPAIGN', ownerId: participant.campaignId, accountType: FinancialAccountType.CAMPAIGN_FUNDS, currency: finance.currency };
    const held = await this.ledger.getBalance(account, tx);
    if (held < finance.committedAmountMinor) throw new ConflictException('The reserved campaign balance could not be reconciled');

    const result = await this.ledger.postCampaignSettlement({
      referenceId: participant.id,
      campaignId: participant.campaignId,
      influencerProfileId: participant.influencerProfileId,
      totalAmountMinor: breakdown.baseAmountMinor,
      influencerPayableMinor: breakdown.influencerPayableMinor,
      platformFeeMinor: breakdown.totalFeeMinor,
      platformRevenueMinor: breakdown.platformNetRevenueMinor,
      taxAmountMinor: breakdown.taxAmountMinor,
      idempotencyKey: `collaboration:${participant.id}:settlement`,
      currency: finance.currency,
    }, tx);

    if (!result.created) {
      throw new ConflictException('A settlement already exists for this collaboration. Reconcile its allocation before retrying.');
    }
    await tx.campaignFinance.update({
      where: { campaignId: participant.campaignId },
      data: {
        committedAmountMinor: { decrement: breakdown.baseAmountMinor },
        influencerPayableMinor: { increment: breakdown.influencerPayableMinor },
        platformFeeMinor: { increment: breakdown.totalFeeMinor },
        taxAmountMinor: { increment: breakdown.taxAmountMinor },
        remainingAmountMinor: held - breakdown.baseAmountMinor,
      },
    });
    await tx.campaignParticipant.update({ where: { id: participant.id }, data: { allocationStatus: 'RELEASED' } });
    await tx.financialAuditLog.create({ data: {
      actorType: 'SYSTEM', actorId, action: 'COLLABORATION_PAYABLE_CREDITED',
      entityType: 'CAMPAIGN_FINANCE', entityId: participant.campaignId,
      metadata: {
        participantId, influencerProfileId: participant.influencerProfileId, transactionId: result.transactionId,
        currency: finance.currency, payableMinor: breakdown.influencerPayableMinor.toString(),
      },
    } });

    return { credited: true };
  }
}
