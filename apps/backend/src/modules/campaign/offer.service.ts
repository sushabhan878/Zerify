import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  Logger,
  ConflictException,
} from '@nestjs/common';
import { CampaignRepository } from './campaign.repository';
import { CreateOfferDto } from './dto/create-offer.dto';
import { InviteCreatorDto } from './dto/invite-creator.dto';
import { CounterOfferDto } from './dto/counter-offer.dto';
import { OfferStatus, ApplicationStatus, CampaignStatus, CampaignDeliverable, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { ConversationService } from '../messaging/conversation.service';
import { MessageService } from '../messaging/message.service';

type OfferedDeliverable = Omit<CampaignDeliverable, 'dueDate' | 'publicationDeadline'> & {
  dueDate?: string | null;
  publicationDeadline?: string | null;
};

function snapshotDeliverables(deliverables: CampaignDeliverable[], endDate?: Date | null) {
  return deliverables.map((item) => ({
    ...item,
    dueDate: (item.dueDate ?? endDate)?.toISOString() ?? null,
  }));
}

@Injectable()
export class OfferService {
  private readonly logger = new Logger(OfferService.name);

  constructor(
    private readonly repository: CampaignRepository,
    private readonly prisma: PrismaService,
    private readonly conversationService: ConversationService,
    private readonly messageService: MessageService,
  ) { }

  private updatePendingOffer(offer: any, data: Prisma.CampaignOfferUpdateInput, applicationData?: Prisma.CampaignApplicationUpdateInput) {
    return this.prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM campaigns WHERE id = ${offer.campaignId} FOR UPDATE`;
      const current = await tx.campaignOffer.findUniqueOrThrow({ where: { id: offer.id }, include: { application: true } });
      if (current.status !== OfferStatus.PENDING || current.updatedAt.getTime() !== offer.updatedAt.getTime()) {
        throw new ConflictException('This offer has changed. Refresh before responding.');
      }
      if (!['APPLIED', 'UNDER_REVIEW', 'SHORTLISTED', 'OFFER_SENT'].includes(current.application.status)) {
        throw new BadRequestException('This application is no longer accepting offer changes');
      }
      const updated = await tx.campaignOffer.update({ where: { id: offer.id }, data });
      if (applicationData) await tx.campaignApplication.update({ where: { id: offer.applicationId }, data: applicationData });
      return updated;
    }, { maxWait: 15000, timeout: 30000 });
  }

  async sendOffer(userId: string, applicationId: string, dto: CreateOfferDto) {
    const application = await this.repository.findApplicationById(applicationId);
    if (!application) {
      throw new NotFoundException('Application not found');
    }

    // Verify requesting user owns the campaign
    if (['DELETED', 'CANCELLED', 'COMPLETED'].includes(application.campaign.status)) {
      throw new BadRequestException('This campaign is closed to new offers');
    }
    if (application.campaign.brandProfile.userId !== userId) {
      throw new ForbiddenException('Only the campaign owner can send offers');
    }

    if (
      [
        ApplicationStatus.REJECTED,
        ApplicationStatus.WITHDRAWN,
        ApplicationStatus.OFFER_ACCEPTED,
      ].includes(application.status as any)
    ) {
      throw new BadRequestException(`Cannot send offer for application with status ${application.status}`);
    }

    // Create terms snapshot
    const termsSnapshot = {
      campaignTitle: application.campaign.title,
      platforms: application.campaign.platforms,
      deliverables: snapshotDeliverables(
        application.campaign.deliverables,
        dto.endDate ? new Date(dto.endDate) : application.campaign.endDate,
      ),
      budgetPaymentModel: dto.compensationPaymentModel || 'FIXED',
      compensationAmount: dto.compensationAmount,
      currency: dto.compensationCurrency || 'USD',
      startDate: dto.startDate,
      endDate: dto.endDate,
      responseDeadline: dto.responseDeadline,
      isCounterOffer: Boolean(dto.isCounterOffer),
      counterBy: dto.isCounterOffer ? 'BRAND' : undefined,
      counterRate: dto.isCounterOffer ? dto.compensationAmount : undefined,
      counterCurrency: dto.isCounterOffer ? dto.compensationCurrency || 'USD' : undefined,
      originalProposedAmount: application.proposedAmount,
    };

    const existingPendingOffer = await this.prisma.campaignOffer.findFirst({
      where: { applicationId, status: OfferStatus.PENDING },
    });

    const offer = existingPendingOffer
      ? await this.updatePendingOffer(existingPendingOffer, {
            compensationAmount: dto.compensationAmount,
            compensationCurrency: dto.compensationCurrency || 'USD',
            compensationPaymentModel: dto.compensationPaymentModel,
            startDate: dto.startDate ? new Date(dto.startDate) : undefined,
            endDate: dto.endDate ? new Date(dto.endDate) : undefined,
            responseDeadline: dto.responseDeadline ? new Date(dto.responseDeadline) : undefined,
            termsSnapshot: termsSnapshot as any,
            customNotes: dto.customNotes,
            sentBy: userId,
            sentAt: new Date(),
            status: OfferStatus.PENDING,
          }, { status: ApplicationStatus.OFFER_SENT })
      : await this.repository.createOffer({
          campaignId: application.campaignId,
          application: { connect: { id: applicationId } },
          influencerProfileId: application.influencerProfileId,
          compensationAmount: dto.compensationAmount,
          compensationCurrency: dto.compensationCurrency || 'USD',
          compensationPaymentModel: dto.compensationPaymentModel,
          startDate: dto.startDate ? new Date(dto.startDate) : undefined,
          endDate: dto.endDate ? new Date(dto.endDate) : undefined,
          responseDeadline: dto.responseDeadline ? new Date(dto.responseDeadline) : undefined,
          termsSnapshot: termsSnapshot as any,
          customNotes: dto.customNotes,
          sentBy: userId,
          status: OfferStatus.PENDING,
        });

    // Update application status to OFFER_SENT
    if (!existingPendingOffer) await this.repository.updateApplicationStatus(applicationId, ApplicationStatus.OFFER_SENT);

    return offer;
  }

  async acceptOffer(userId: string, offerId: string, expectedUpdatedAt?: string) {
    const offer = await this.repository.findOfferById(offerId);
    if (!offer) {
      throw new NotFoundException('Offer not found');
    }

    const snapshot = (offer.termsSnapshot as Record<string, any>) || {};
    if (offer.application.campaign.status === CampaignStatus.DELETED) throw new BadRequestException('Campaign has been deleted');
    const isBrandAcceptingCreatorCounter =
      Boolean(snapshot.isCounterOffer) &&
      snapshot.counterBy === 'INFLUENCER' &&
      offer.application.campaign.brandProfile.userId === userId;

    const isInfluencerAcceptingOffer =
      offer.application.influencerProfile.userId === userId &&
      (!snapshot.isCounterOffer || snapshot.counterBy === 'BRAND');

    if (!isBrandAcceptingCreatorCounter && !isInfluencerAcceptingOffer) {
      throw new ForbiddenException(
        snapshot.isCounterOffer && snapshot.counterBy === 'INFLUENCER'
          ? 'You cannot accept your own counter offer. Waiting for brand acceptance.'
          : 'You can only accept offers sent to you',
      );
    }

    if (offer.status !== OfferStatus.PENDING) {
      throw new BadRequestException(`Offer is already in ${offer.status} status`);
    }

    if (offer.responseDeadline && new Date() > new Date(offer.responseDeadline)) {
      await this.repository.updateOfferStatus(offerId, OfferStatus.OFFER_EXPIRED);
      throw new BadRequestException('This offer has expired');
    }

    if (expectedUpdatedAt && new Date(expectedUpdatedAt).getTime() !== offer.updatedAt.getTime()) {
      throw new ConflictException('The offer terms have changed. Refresh before accepting.');
    }

    if (!Array.isArray(snapshot.deliverables)) {
      throw new ConflictException('This offer has no saved deliverable terms. Ask the brand to send an updated offer.');
    }

    const templateDeliverables = (snapshot.deliverables as OfferedDeliverable[]).map((d) => ({
      platform: d.platform || undefined,
      type: d.type,
      title: d.title || undefined,
      description: d.description || undefined,
      quantity: d.quantity,
      dueDate: d.dueDate ? new Date(d.dueDate) : offer.endDate ?? undefined,
      requirements: {
        requiresPreApproval: d.requiresPreApproval,
        requiresPublication: d.requiresPublication,
        allowLateSubmission: d.allowLateSubmission,
        publicationDeadline: d.publicationDeadline ?? undefined,
        revisionLimit: d.revisionLimit ?? 2,
        maxFileSizeMb: d.maxFileSizeMb,
        allowedMimeTypes: d.allowedMimeTypes,
        mandatoryHashtags: d.mandatoryHashtags,
        mandatoryMentions: d.mandatoryMentions,
        requiredCta: d.requiredCta,
        instructions: d.instructions,
      },
    }));

    const finalAgreedAmount =
      isBrandAcceptingCreatorCounter && snapshot.counterRate != null
        ? Number(snapshot.counterRate)
        : offer.compensationAmount;

    const finalAgreedCurrency =
      isBrandAcceptingCreatorCounter && snapshot.counterCurrency
        ? snapshot.counterCurrency
        : offer.compensationCurrency;

    const participant = await this.repository.acceptOfferAndCreateParticipant({
      offerId,
      expectedOfferUpdatedAt: offer.updatedAt,
      campaignId: offer.campaignId,
      influencerProfileId: offer.influencerProfileId,
      socialAccountId: offer.application.socialAccountId,
      applicationId: offer.applicationId,
      agreedAmount: finalAgreedAmount,
      agreedCurrency: finalAgreedCurrency,
      agreedPaymentModel: offer.compensationPaymentModel,
      deliverables: templateDeliverables,
    });

    let conversationId: string | undefined;
    try {
      const brandUserId = offer.application.campaign.brandProfile?.userId;
      const influencerUserId = offer.application.influencerProfile?.userId;

      if (brandUserId && influencerUserId) {
        const conversation = await this.conversationService.resolveCollaborationConversation({
          applicationId: offer.applicationId,
          campaignId: offer.campaignId,
          brandUserId,
          influencerUserId,
        });

        conversationId = conversation.id;

        const influencerName =
          offer.application.influencerProfile?.user?.name ||
          offer.application.influencerProfile?.handle ||
          'The creator';
        const campaignTitle = offer.application.campaign?.title || 'the campaign';

        await this.messageService.createSystemMessage({
          conversationId: conversation.id,
          text: isBrandAcceptingCreatorCounter
            ? `🎉 Brand accepted ${influencerName}'s counter offer for "${campaignTitle}"! The collaboration is confirmed.`
            : `🎉 ${influencerName} accepted the offer for "${campaignTitle}"! The collaboration is confirmed.`,
          systemEvent: 'COLLABORATION_OFFER_ACCEPTED',
          metadata: {
            offerId: offer.id,
            campaignId: offer.campaignId,
            applicationId: offer.applicationId,
            agreedAmount: finalAgreedAmount,
            agreedCurrency: finalAgreedCurrency,
            systemEvent: 'COLLABORATION_OFFER_ACCEPTED',
          },
          clientMessageId: `offer_accepted:${offer.id}`,
        });

        this.logger.log(
          `Created collaboration conversation ${conversationId} for offer ${offerId} between brand ${brandUserId} and influencer ${influencerUserId}`,
        );
      }
    } catch (msgErr: any) {
      this.logger.error('Failed to initialize conversation on offer accept:', msgErr?.stack || msgErr);
    }

    return {
      ...participant,
      conversationId,
    };
  }

  async declineOffer(userId: string, offerId: string) {
    const offer = await this.repository.findOfferById(offerId);
    if (!offer) {
      throw new NotFoundException('Offer not found');
    }

    if (offer.application.campaign.status === CampaignStatus.DELETED) {
      throw new BadRequestException('Campaign has been deleted');
    }

    const snapshot = (offer.termsSnapshot as Record<string, any>) || {};
    const isBrandRejectingCounter =
      Boolean(snapshot.isCounterOffer) &&
      snapshot.counterBy === 'INFLUENCER' &&
      offer.application.campaign.brandProfile.userId === userId;

    const isInfluencerDeclining =
      offer.application.influencerProfile.userId === userId;

    if (!isBrandRejectingCounter && !isInfluencerDeclining) {
      throw new ForbiddenException('You can only decline offers sent to you');
    }

    if (offer.status !== OfferStatus.PENDING) {
      throw new BadRequestException(`Offer is already in ${offer.status} status`);
    }

    if (isBrandRejectingCounter) {
      const existingSnapshot = (offer.termsSnapshot as Record<string, any>) || {};
      const updatedSnapshot = {
        ...existingSnapshot,
        counterStatus: 'REJECTED',
        counterRejectedAt: new Date().toISOString(),
      };

      await this.updatePendingOffer(offer, {
        status: OfferStatus.DECLINED, termsSnapshot: updatedSnapshot, respondedAt: new Date(),
      }, { status: ApplicationStatus.REJECTED, rejectedAt: new Date() });

      try {
        const brandUserId = offer.application.campaign.brandProfile?.userId;
        const influencerUserId = offer.application.influencerProfile?.userId;
        if (brandUserId && influencerUserId) {
          const conversation = await this.conversationService.resolveCollaborationConversation({
            applicationId: offer.applicationId,
            campaignId: offer.campaignId,
            brandUserId,
            influencerUserId,
          });

          await this.messageService.createSystemMessage({
            conversationId: conversation.id,
            text: `❌ The brand has declined the counter offer for "${offer.application.campaign?.title}".`,
            systemEvent: 'COLLABORATION_COUNTER_DECLINED',
            metadata: { offerId: offer.id, applicationId: offer.applicationId },
            clientMessageId: `counter_declined:${offer.id}_${Date.now()}`,
          });
        }
      } catch (e) {}

      return { success: true, message: 'Counter offer rejected' };
    }

    await this.updatePendingOffer(offer, { status: OfferStatus.DECLINED, respondedAt: new Date() }, { status: ApplicationStatus.OFFER_DECLINED });

    return { success: true, message: 'Offer declined' };
  }

  async counterOffer(userId: string, offerId: string, dto: CounterOfferDto) {
    const offer = await this.repository.findOfferById(offerId);
    if (!offer) {
      throw new NotFoundException('Offer not found');
    }

    const isBrand = offer.application.campaign.brandProfile.userId === userId;
    if (offer.application.campaign.status === CampaignStatus.DELETED) throw new BadRequestException('Campaign has been deleted');
    const isInfluencer = offer.application.influencerProfile.userId === userId;

    if (!isBrand && !isInfluencer) {
      throw new ForbiddenException('You are not authorized to counter this offer');
    }

    if (offer.status !== OfferStatus.PENDING) {
      throw new BadRequestException(`Cannot counter offer in ${offer.status} status`);
    }

    if (offer.responseDeadline && new Date() > new Date(offer.responseDeadline)) {
      await this.repository.updateOfferStatus(offerId, OfferStatus.OFFER_EXPIRED);
      throw new BadRequestException('This offer has expired');
    }

    const existingSnapshot = (offer.termsSnapshot as Record<string, any>) || {};

    if (isBrand) {
      // Brand counters an existing offer and updates binding offer compensation
      const updatedTermsSnapshot = {
        ...existingSnapshot,
        isCounterOffer: true,
        counterBy: 'BRAND',
        counterRate: dto.proposedAmount,
        counterCurrency: dto.proposedCurrency || offer.compensationCurrency || 'USD',
        originalRate: existingSnapshot.counterRate || offer.compensationAmount,
        counterNotes: dto.message?.trim() || '',
        counterAt: new Date().toISOString(),
      };

      await this.updatePendingOffer(
        offer,
        {
          compensationAmount: dto.proposedAmount,
          compensationCurrency: dto.proposedCurrency || offer.compensationCurrency || 'USD',
          termsSnapshot: updatedTermsSnapshot,
        },
        {
          status: ApplicationStatus.OFFER_SENT,
          proposedAmount: dto.proposedAmount,
          proposedCurrency: dto.proposedCurrency || offer.compensationCurrency || 'USD',
          applicationMessage:
            dto.message?.trim() ||
            `Brand submitted counter offer of ${dto.proposedCurrency || '$'}${dto.proposedAmount}`,
          reviewNotes: 'BRAND_COUNTER_OFFER',
          submittedAt: new Date(),
        },
      );

      try {
        const brandUserId = offer.application.campaign.brandProfile?.userId;
        const influencerUserId = offer.application.influencerProfile?.userId;
        if (brandUserId && influencerUserId) {
          const conversation = await this.conversationService.resolveCollaborationConversation({
            applicationId: offer.applicationId,
            campaignId: offer.campaignId,
            brandUserId,
            influencerUserId,
          });

          const brandName = offer.application.campaign.brandProfile?.companyName || 'Brand';
          await this.messageService.createSystemMessage({
            conversationId: conversation.id,
            text: `💬 ${brandName} countered with a proposed rate of ${dto.proposedCurrency || '$'}${dto.proposedAmount}${dto.message?.trim() ? `: "${dto.message.trim()}"` : ''}.`,
            systemEvent: 'COLLABORATION_COUNTER_OFFER',
            metadata: {
              offerId: offer.id,
              campaignId: offer.campaignId,
              applicationId: offer.applicationId,
              counterRate: dto.proposedAmount,
              counterNotes: dto.message,
              counterBy: 'BRAND',
            },
            clientMessageId: `brand_counter:${offer.id}_${Date.now()}`,
          });
        }
      } catch (msgErr: any) {
        this.logger.warn(`Could not send counter offer notification message: ${msgErr?.message}`);
      }

      return this.repository.findOfferById(offerId);
    }

    // Influencer counters
    const updatedTermsSnapshot = {
      ...existingSnapshot,
      isCounterOffer: true,
      counterBy: 'INFLUENCER',
      counterRate: dto.proposedAmount,
      counterCurrency: dto.proposedCurrency || offer.compensationCurrency || 'USD',
      originalRate: offer.compensationAmount,
      counterNotes: dto.message?.trim() || '',
      counterAt: new Date().toISOString(),
    };

    // Update CampaignOffer with counter terms
    await this.updatePendingOffer(offer, { termsSnapshot: updatedTermsSnapshot }, {
        status: ApplicationStatus.UNDER_REVIEW,
        proposedAmount: dto.proposedAmount,
        proposedCurrency: dto.proposedCurrency || offer.compensationCurrency || 'USD',
        applicationMessage:
          dto.message?.trim() ||
          `Creator submitted counter proposal of ${dto.proposedCurrency || '$'}${dto.proposedAmount}`,
        reviewNotes: 'COUNTER_OFFER',
        submittedAt: new Date(),
    });

    // Notify brand via real-time system message in conversation thread
    try {
      const brandUserId = offer.application.campaign.brandProfile?.userId;
      if (brandUserId) {
        const conversation = await this.conversationService.resolveCollaborationConversation({
          applicationId: offer.applicationId,
          campaignId: offer.campaignId,
          brandUserId,
          influencerUserId: userId,
        });

        const influencerName =
          offer.application.influencerProfile?.user?.name ||
          offer.application.influencerProfile?.handle ||
          'The creator';

        await this.messageService.createSystemMessage({
          conversationId: conversation.id,
          text: `💬 ${influencerName} submitted a counter offer of ${dto.proposedCurrency || '$'}${dto.proposedAmount}${dto.message?.trim() ? ` with note: "${dto.message.trim()}"` : ''}.`,
          systemEvent: 'COLLABORATION_COUNTER_OFFER',
          metadata: {
            offerId: offer.id,
            campaignId: offer.campaignId,
            applicationId: offer.applicationId,
            counterRate: dto.proposedAmount,
            counterNotes: dto.message,
            counterBy: 'INFLUENCER',
          },
          clientMessageId: `counter_offer:${offer.id}_${Date.now()}`,
        });
      }
    } catch (msgErr: any) {
      this.logger.warn(`Could not send counter offer notification message: ${msgErr?.message}`);
    }

    return this.repository.findOfferById(offerId);
  }

  async cancelCounterOffer(userId: string, offerId: string) {
    const offer = await this.repository.findOfferById(offerId);
    if (!offer) {
      throw new NotFoundException('Offer not found');
    }

    if (offer.application.campaign.status === CampaignStatus.DELETED) {
      throw new BadRequestException('Campaign has been deleted');
    }

    if (offer.application.influencerProfile.userId !== userId) {
      throw new ForbiddenException('You can only cancel your own counter offers');
    }

    if (offer.status !== OfferStatus.PENDING) {
      throw new BadRequestException(`Cannot cancel counter offer in ${offer.status} status`);
    }

    const existingSnapshot = (offer.termsSnapshot as Record<string, any>) || {};
    const updatedTermsSnapshot = {
      ...existingSnapshot,
      isCounterOffer: false,
      counterBy: null,
      counterRate: null,
      counterNotes: null,
      counterCancelledAt: new Date().toISOString(),
    };

    await this.updatePendingOffer(offer, { termsSnapshot: updatedTermsSnapshot }, {
        status: ApplicationStatus.OFFER_SENT,
        proposedAmount: offer.compensationAmount,
        proposedCurrency: offer.compensationCurrency,
        reviewNotes: 'OFFER_SENT',
    });

    return this.repository.findOfferById(offerId);
  }

  async cancelOffer(userId: string, offerId: string) {
    const offer = await this.repository.findOfferById(offerId);
    if (!offer) {
      throw new NotFoundException('Offer not found');
    }

    if (offer.application.campaign.status === CampaignStatus.DELETED) {
      throw new BadRequestException('Campaign has been deleted');
    }

    if (offer.application.campaign.brandProfile.userId !== userId) {
      throw new ForbiddenException('Only the campaign owner can cancel sent offers');
    }

    if (offer.status !== OfferStatus.PENDING) {
      throw new BadRequestException(`Cannot cancel offer in ${offer.status} status`);
    }

    await this.updatePendingOffer(offer, { status: OfferStatus.CANCELLED, respondedAt: new Date() }, { status: ApplicationStatus.SHORTLISTED });
    return { success: true, message: 'Offer cancelled' };
  }

  async getOfferDetails(offerId: string, userId: string) {
    const offer = await this.repository.findOfferById(offerId);
    if (!offer) {
      throw new NotFoundException('Offer not found');
    }
    if (offer.application.campaign.brandProfile.userId !== userId && offer.application.influencerProfile.userId !== userId) {
      throw new ForbiddenException('You cannot view this offer');
    }
    return offer;
  }

  async listOffersForInfluencer(userId: string) {
    const influencerProfile = await this.prisma.influencerProfile.findUnique({
      where: { userId },
    });
    if (!influencerProfile) {
      throw new ForbiddenException('Influencer profile not found');
    }
    return this.repository.listOffersForInfluencer(influencerProfile.id);
  }

  async listOffersForCampaign(campaignId: string, userId: string) {
    const campaign = await this.prisma.campaign.findUnique({ where: { id: campaignId }, include: { brandProfile: true } });
    if (!campaign) throw new NotFoundException('Campaign not found');
    if (campaign.brandProfile.userId !== userId) throw new ForbiddenException('Only the campaign owner can view offers');
    return this.repository.listOffersForCampaign(campaignId);
  }

  async inviteCreator(userId: string, campaignId: string, dto: InviteCreatorDto) {
    const campaign = await this.prisma.campaign.findUnique({
      where: { id: campaignId },
      include: { brandProfile: true, deliverables: true },
    });
    if (!campaign) {
      throw new NotFoundException('Campaign not found');
    }
    if (campaign.brandProfile.userId !== userId) {
      throw new ForbiddenException('Only the campaign owner can send invitations');
    }

    if (
      campaign.status !== CampaignStatus.ACTIVE &&
      campaign.status !== CampaignStatus.OPEN &&
      campaign.status !== CampaignStatus.FILLING
    ) {
      throw new BadRequestException('Invitations can only be sent for active campaigns');
    }

    if (campaign.maxParticipants) {
      const joinedCount = await this.prisma.campaignParticipant.count({
        where: { campaignId, status: { not: 'PARTICIPANT_CANCELLED' } },
      });
      if (joinedCount >= campaign.maxParticipants) {
        throw new BadRequestException('Campaign has already reached its maximum number of participants');
      }
    }

    // Resolve influencer profile by id or userId
    let influencer = await this.prisma.influencerProfile.findUnique({
      where: { id: dto.influencerProfileId },
      include: {
        user: {
          include: { socialAccounts: true },
        },
      },
    });

    if (!influencer) {
      influencer = await this.prisma.influencerProfile.findUnique({
        where: { userId: dto.influencerProfileId },
        include: {
          user: {
            include: { socialAccounts: true },
          },
        },
      });
    }

    if (!influencer) {
      throw new NotFoundException('Influencer profile not found');
    }

    // Check if already invited (pending or accepted offer)
    const existingOffer = await this.prisma.campaignOffer.findFirst({
      where: {
        campaignId,
        influencerProfileId: influencer.id,
        status: { in: [OfferStatus.PENDING, OfferStatus.ACCEPTED] },
      },
    });

    if (existingOffer) {
      throw new BadRequestException('Already invited for this campaign');
    }

    // Resolve existing connected social account (never synthesize fake placeholder tokens)
    const connectedAccounts =
      influencer.user?.socialAccounts?.length
        ? influencer.user.socialAccounts
        : await this.prisma.socialAccount.findMany({
            where: { userId: influencer.userId },
          });

    const socialAccount =
      connectedAccounts.find((a) => a.status === 'CONNECTED') || connectedAccounts[0];

    if (!socialAccount) {
      throw new BadRequestException(
        'Creator must connect at least one social media account before receiving a direct invitation',
      );
    }

    // Find or create CampaignApplication
    let application = await this.prisma.campaignApplication.findFirst({
      where: {
        campaignId,
        influencerProfileId: influencer.id,
      },
    });

    if (!application) {
      application = await this.prisma.campaignApplication.create({
        data: {
          campaignId,
          influencerProfileId: influencer.id,
          socialAccountId: socialAccount.id,
          status: ApplicationStatus.OFFER_SENT,
          proposedAmount: dto.compensationAmount,
          proposedCurrency: dto.compensationCurrency || 'USD',
          applicationMessage: dto.customNotes || 'Direct brand invitation',
          reviewNotes: 'DIRECT_INVITE',
          profileSnapshot: {
            displayName: influencer.user?.name || influencer.handle,
            username: socialAccount.username,
            platform: socialAccount.platform,
            avatarUrl: influencer.avatarUrl,
            categories: influencer.niches || [],
            location: { location: influencer.location },
          },
        },
      });
    } else {
      await this.prisma.campaignApplication.update({
        where: { id: application.id },
        data: {
          status: ApplicationStatus.OFFER_SENT,
          proposedAmount: dto.compensationAmount,
          proposedCurrency: dto.compensationCurrency || 'USD',
        },
      });
    }

    // Create terms snapshot
    const termsSnapshot = {
      campaignTitle: campaign.title,
      platforms: campaign.platforms,
      deliverables: snapshotDeliverables(campaign.deliverables, dto.endDate ? new Date(dto.endDate) : campaign.endDate),
      budgetPaymentModel: dto.compensationPaymentModel || 'FIXED',
      compensationAmount: dto.compensationAmount,
      currency: dto.compensationCurrency || 'USD',
      startDate: dto.startDate,
      endDate: dto.endDate,
      responseDeadline: dto.responseDeadline,
      customNotes: dto.customNotes,
    };

    const offer = await this.prisma.campaignOffer.create({
      data: {
        campaignId,
        applicationId: application.id,
        influencerProfileId: influencer.id,
        compensationAmount: dto.compensationAmount,
        compensationCurrency: dto.compensationCurrency || 'USD',
        compensationPaymentModel: (dto.compensationPaymentModel as any) || 'FIXED',
        startDate: dto.startDate ? new Date(dto.startDate) : undefined,
        endDate: dto.endDate ? new Date(dto.endDate) : undefined,
        responseDeadline: dto.responseDeadline ? new Date(dto.responseDeadline) : undefined,
        termsSnapshot: termsSnapshot as any,
        customNotes: dto.customNotes,
        sentBy: userId,
        status: OfferStatus.PENDING,
      },
      include: {
        application: {
          include: {
            influencerProfile: {
              include: { user: true },
            },
            socialAccount: true,
          },
        },
      },
    });

    try {
      const conversation = await this.conversationService.resolveCollaborationConversation({
        applicationId: application.id,
        campaignId,
        brandUserId: userId,
        influencerUserId: influencer.userId,
      });

      await this.messageService.createSystemMessage({
        conversationId: conversation.id,
        text: `📩 Brand sent a collaboration invitation for "${campaign.title}" (${dto.compensationCurrency || '$'}${dto.compensationAmount}).`,
        systemEvent: 'COLLABORATION_OFFER_SENT',
        metadata: {
          offerId: offer.id,
          campaignId,
          applicationId: application.id,
        },
        clientMessageId: `offer_invite:${offer.id}`,
      });
    } catch (msgErr: any) {
      this.logger.warn(`Could not start conversation for direct invite: ${msgErr?.message}`);
    }

    return offer;
  }

  async getInvitedCampaignIdsForBrand(brandUserId: string, creatorId: string): Promise<string[]> {
    let influencer = await this.prisma.influencerProfile.findUnique({
      where: { id: creatorId },
      select: { id: true },
    });
    if (!influencer) {
      influencer = await this.prisma.influencerProfile.findUnique({
        where: { userId: creatorId },
        select: { id: true },
      });
    }
    if (!influencer) return [];

    const brandProfile = await this.prisma.brandProfile.findUnique({
      where: { userId: brandUserId },
      select: { id: true },
    });
    if (!brandProfile) return [];

    const brandCampaigns = await this.prisma.campaign.findMany({
      where: { brandProfileId: brandProfile.id },
      select: { id: true },
    });
    const campaignIds = brandCampaigns.map((c) => c.id);
    if (campaignIds.length === 0) return [];

    const offers = await this.prisma.campaignOffer.findMany({
      where: {
        influencerProfileId: influencer.id,
        campaignId: { in: campaignIds },
        status: { in: [OfferStatus.PENDING, OfferStatus.ACCEPTED] },
      },
      select: { campaignId: true },
    });

    return Array.from(new Set(offers.map((o) => o.campaignId)));
  }
}
