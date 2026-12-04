import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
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
    const participant = await this.repository.findParticipantById(participantId);
    if (!participant) {
      throw new NotFoundException('Participant not found');
    }

    // Only brand can mark completed
    if (participant.campaign.brandProfile.userId !== userId) {
      throw new ForbiddenException('Only the campaign owner can complete a participant');
    }

    // Check if all deliverables are approved/verified
    const allDeliverables = participant.deliverables || [];
    if (participant.status !== 'PARTICIPANT_ACTIVE' || allDeliverables.length === 0) {
      throw new BadRequestException('Only an active collaboration with deliverables can be completed');
    }
    const pendingDeliverables = allDeliverables.filter(
      (d) => d.status !== 'VERIFIED' && !(d.status === 'APPROVED' && (d.requirements as any)?.requiresPublication === false),
    );

    if (pendingDeliverables.length > 0) {
      throw new BadRequestException(
        `Cannot complete participant with ${pendingDeliverables.length} unapproved/unverified deliverables`,
      );
    }

    const updated = await this.repository.updateParticipantStatus(
      participantId,
      ParticipantStatus.PARTICIPANT_COMPLETED,
    );

    // Auto-record to influencer brand partner network
    try {
      if (participant.influencerProfileId && participant.campaign?.brandProfileId) {
        const brand = participant.campaign.brandProfile;
        const brandName = (brand as any).user?.name || brand.companyName || 'Brand Partner';
        const contactLead = (brand as any).user?.name || 'Brand Partnerships Lead';
        const campaignRecord = participant.campaign.title || 'Completed Campaign';

        const existing = await (this.prisma as any).influencerBrandPartner.findUnique({
          where: {
            influencerProfileId_brandProfileId: {
              influencerProfileId: participant.influencerProfileId,
              brandProfileId: participant.campaign.brandProfileId,
            },
          },
        });

        if (existing) {
          const newDeals = existing.totalDeals + 1;
          const newPaid = existing.totalPaid || 0;
          const pastList = Array.isArray(existing.pastCampaignsList)
            ? [...existing.pastCampaignsList, campaignRecord]
            : [campaignRecord];

          await (this.prisma as any).influencerBrandPartner.update({
            where: { id: existing.id },
            data: {
              totalDeals: newDeals,
              totalPaid: newPaid,
              lastWorked: new Date(),
              pastCampaignsList: pastList,
              relationshipTag:
                newDeals >= 2 && existing.relationshipTag !== 'PREFERRED'
                  ? 'REPEAT_SPONSOR'
                  : existing.relationshipTag,
            },
          });
        } else {
          await (this.prisma as any).influencerBrandPartner.create({
            data: {
              influencerProfileId: participant.influencerProfileId,
              brandProfileId: participant.campaign.brandProfileId,
              totalDeals: 1,
              totalPaid: 0,
              lastWorked: new Date(),
              pastCampaignsList: [campaignRecord],
              relationshipTag: 'COMPLETED',
              contactPerson: contactLead,
              contactRole: 'Influencer Marketing Manager',
              rating: 5.0,
            },
          });
        }
      }
    } catch (e) {
      console.warn('Could not auto-record influencer brand partner network entry:', e);
    }

    return updated;
  }

  async cancelParticipant(userId: string, participantId: string) {
    const participant = await this.repository.findParticipantById(participantId);
    if (!participant) {
      throw new NotFoundException('Participant not found');
    }

    const isBrand = participant.campaign.brandProfile.userId === userId;
    if (!isBrand) {
      throw new ForbiddenException('Only the campaign owner can cancel participant collaboration');
    }

    if (participant.status === ParticipantStatus.PARTICIPANT_COMPLETED) {
      throw new BadRequestException('Cannot cancel an already completed collaboration');
    }
    if (participant.status === ParticipantStatus.PARTICIPANT_CANCELLED) {
      throw new BadRequestException('Collaboration has already been cancelled');
    }

    return this.repository.updateParticipantStatus(
      participantId,
      ParticipantStatus.PARTICIPANT_CANCELLED,
    );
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
