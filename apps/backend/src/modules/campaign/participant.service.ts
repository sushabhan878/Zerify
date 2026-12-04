import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { CampaignSettlementService } from '../payment/campaign-settlement.service';
import { isDeliverableComplete } from './deliverable-rules';
import { CampaignFundingService } from '../payment/campaign-funding.service';
import { CampaignRepository } from './campaign.repository';
import { ParticipantStatus, OfferStatus } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class ParticipantService {
  constructor(
    private readonly repository: CampaignRepository,
    private readonly prisma: PrismaService,
    private readonly funding: CampaignFundingService,
    private readonly settlement: CampaignSettlementService,
  ) {}

  async listCampaignParticipants(campaignId: string, userId: string) {
    const campaign = await this.prisma.campaign.findUnique({ where: { id: campaignId }, include: { brandProfile: true } });
    if (!campaign || campaign.brandProfile.userId !== userId) throw new ForbiddenException('Only the campaign owner can view participants');
    const participants = await this.repository.listParticipantsForCampaign(campaignId);

    // Flag creators the brand already has a relationship with from BEFORE this
    // campaign: a prior confirmed participation, an accepted offer on another
    // campaign, or a recorded deal in the influencer-brand partner network.
    const [pastParticipants, acceptedOffers, brandPartners] = await Promise.all([
      this.prisma.campaignParticipant.findMany({
        where: {
          campaignId: { not: campaignId },
          campaign: { brandProfile: { userId } },
          status: { in: [ParticipantStatus.CONFIRMED, ParticipantStatus.PARTICIPANT_ACTIVE, ParticipantStatus.PARTICIPANT_COMPLETED] },
        },
        select: { influencerProfileId: true },
      }),
      this.prisma.campaignOffer.findMany({
        where: {
          application: { campaignId: { not: campaignId }, campaign: { brandProfile: { userId } } },
          status: OfferStatus.ACCEPTED,
        },
        select: { influencerProfileId: true },
      }),
      (this.prisma as any).influencerBrandPartner.findMany({
        where: { brandProfileId: campaign.brandProfileId, totalDeals: { gt: 0 } },
        select: { influencerProfileId: true },
      }),
    ]);
    const priorCollaboratorIds = new Set<string>(
      [...pastParticipants, ...acceptedOffers, ...brandPartners].map((row) => row.influencerProfileId),
    );

    return participants.map((p) => ({
      ...p,
      hasWorkedWithBrand: priorCollaboratorIds.has(p.influencerProfileId),
    }));
  }

  async listInfluencerCollaborations(userId: string) {
    const influencerProfile = await this.prisma.influencerProfile.findUnique({
      where: { userId },
    });
    if (!influencerProfile) {
      throw new ForbiddenException('Influencer profile not found');
    }
    return this.repository.listParticipantsForInfluencer(influencerProfile.id);
  }

  async getParticipantDetails(participantId: string, userId: string) {
    const participant = await this.repository.findParticipantById(participantId);
    if (!participant) throw new NotFoundException('Participant not found');
    if (participant.influencerProfile.userId !== userId && participant.campaign.brandProfile.userId !== userId) {
      throw new ForbiddenException('You do not have access to this collaboration');
    }
    const rawPayouts = await this.prisma.zerifyPayout.findMany({
      where: { campaignId: participant.campaignId, influencerProfileId: participant.influencerProfileId },
      select: { id: true, status: true, currency: true, amountMinor: true, failureReason: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
    const payouts = rawPayouts.map(p => ({
      id: p.id,
      status: p.status,
      currency: p.currency,
      amount: Number(p.amountMinor) / 100,
      failureReason: p.failureReason,
      createdAt: p.createdAt,
    }));
    return { ...participant, payouts };
  }

  async startParticipantWork(userId: string, participantId: string) {
    const participant = await this.repository.findParticipantById(participantId);
    if (!participant) {
      throw new NotFoundException('Participant not found');
    }

    const isInfluencer = participant.influencerProfile.userId === userId;
    const isBrand = participant.campaign.brandProfile.userId === userId;

    if (!isInfluencer && !isBrand) {
      throw new ForbiddenException('You do not have permission to update this participant');
    }

    if (!isInfluencer) throw new ForbiddenException('Only the assigned creator can start this campaign');
    if (!['CONFIRMED', 'PARTICIPANT_ACTIVE'].includes(participant.status)) throw new BadRequestException('Only a confirmed collaboration can be started');
    return this.prisma.$transaction(
      async tx => {
        await tx.$queryRaw`SELECT id FROM campaigns WHERE id = ${participant.campaignId} FOR UPDATE`;
        const campaign = await tx.campaign.findUniqueOrThrow({ where: { id: participant.campaignId } });
        if (!['OPEN', 'FILLING', 'ACTIVE'].includes(campaign.status)) throw new BadRequestException('Campaign is no longer active');
        const current = await tx.campaignParticipant.findUniqueOrThrow({ where: { id: participantId } });
        if (current.status === 'PARTICIPANT_ACTIVE') return { started: true };
        if (current.status !== 'CONFIRMED') throw new BadRequestException('Only a confirmed collaboration can be started');
        await this.funding.reserveForStart(tx, campaign, [current]);
        const changed = await tx.campaignParticipant.updateMany({ where: { id: participantId, status: 'CONFIRMED' }, data: { status: 'PARTICIPANT_ACTIVE', startedAt: new Date() } });
        if (!changed.count) throw new BadRequestException('Campaign has already been started or cancelled');
        await tx.participantDeliverable.updateMany({ where: { participantId, status: 'PENDING' }, data: { status: 'IN_PROGRESS' } });
        await tx.deliverableEvent.createMany({ data: participant.deliverables.map(d => ({
          deliverableId: d.id, actorId: userId, actorRole: 'INFLUENCER', eventType: 'CAMPAIGN_STARTED', previousState: d.status, newState: 'IN_PROGRESS',
        })) });
        return { started: true };
      },
      { maxWait: 15000, timeout: 30000 },
    );
  }

  async completeParticipant(userId: string, participantId: string) {
    const participant = await this.requireCampaignOwner(userId, participantId);
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM campaigns WHERE id = ${participant.campaignId} FOR UPDATE`;
      const current = await tx.campaignParticipant.findUniqueOrThrow({
        where: { id: participantId }, include: { deliverables: true, campaign: { select: { status: true } } },
      });
      if (current.status === 'PARTICIPANT_COMPLETED') return current;
      if (current.status !== 'PARTICIPANT_ACTIVE' || !['OPEN', 'FILLING', 'ACTIVE'].includes(current.campaign.status)) {
        throw new BadRequestException('Only an active collaboration in a live campaign can be completed');
      }
      if (!current.deliverables.length || !current.deliverables.every(isDeliverableComplete)) {
        throw new BadRequestException('All required deliverables must be approved or verified before completion');
      }

      await tx.campaignParticipant.update({
        where: { id: participantId },
        data: { status: 'PARTICIPANT_COMPLETED', completedAt: new Date() },
      });
      await this.settlement.creditCompletedCollaboration(tx, participantId, userId);
      return tx.campaignParticipant.findUniqueOrThrow({ where: { id: participantId } });
    }, { maxWait: 15000, timeout: 30000 });
  }

  async getSettlementQuote(userId: string, participantId: string) {
    const participant = await this.requireCampaignOwner(userId, participantId);
    return this.funding.getStartQuote(participant.campaignId, participantId);
  }

  async settleParticipant(userId: string, participantId: string) {
    const participant = await this.requireCampaignOwner(userId, participantId);
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM campaigns WHERE id = ${participant.campaignId} FOR UPDATE`;
      return this.settlement.creditCompletedCollaboration(tx, participantId, userId, true);
    }, { maxWait: 15000, timeout: 30000 });
  }

  async cancelParticipant(userId: string, participantId: string) {
    const participant = await this.requireCampaignOwner(userId, participantId);
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM campaigns WHERE id = ${participant.campaignId} FOR UPDATE`;
      const current = await tx.campaignParticipant.findUniqueOrThrow({ where: { id: participantId } });
      if (current.status === 'PARTICIPANT_CANCELLED') return current;
      if (current.status === 'PARTICIPANT_COMPLETED') {
        throw new BadRequestException('Cannot cancel an already completed collaboration');
      }

      await this.funding.releaseCancelledReservation(tx, participant.campaignId, current);
      return tx.campaignParticipant.update({
        where: { id: participantId },
        data: { status: 'PARTICIPANT_CANCELLED', cancelledAt: new Date(), allocationStatus: 'CANCELLED' },
      });
    }, { maxWait: 15000, timeout: 30000 });
  }

  private async requireCampaignOwner(userId: string, participantId: string) {
    const participant = await this.prisma.campaignParticipant.findUnique({
      where: { id: participantId },
      select: { campaignId: true, campaign: { select: { brandProfile: { select: { userId: true } } } } },
    });
    if (!participant) throw new NotFoundException('Participant not found');
    if (participant.campaign.brandProfile.userId !== userId) {
      throw new ForbiddenException('Only the campaign owner can manage this collaboration');
    }
    return participant;
  }

  async listBrandDeals(userId: string) {
    const brandProfile = await this.prisma.brandProfile.findFirst({
      where: { userId },
    });
    if (!brandProfile) {
      return [];
    }

    return this.prisma.campaignParticipant.findMany({
      where: {
        campaign: {
          brandProfileId: brandProfile.id,
          status: { not: 'DELETED' as any },
        },
      },
      include: {
        campaign: {
          select: {
            id: true,
            title: true,
            status: true,
            coverImageUrl: true,
            budgetCurrency: true,
            startDate: true,
            endDate: true,
            brandProfile: {
              select: {
                id: true,
                companyName: true,
                logoUrl: true,
              },
            },
          },
        },
        influencerProfile: {
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
        },
        deliverables: {
          include: {
            revisions: { orderBy: { version: 'desc' } },
            events: { orderBy: { createdAt: 'desc' } },
          },
        },
        payments: true,
      },
      orderBy: { joinedAt: 'desc' },
    });
  }
}
