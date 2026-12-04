import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { CampaignStatus, PaymentModel, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { OutboxService } from '../messaging/outbox.service';
import { OUTBOX_EVENTS } from '../messaging/events/messaging-events';
import { UpdateCampaignDto } from './dto/update-campaign.dto';
import { buildCampaignUpdate, campaignChanges } from './campaign-edit.utils';

const relations = { product: true, requirement: true, deliverables: { orderBy: { createdAt: 'asc' as const } }, brandProfile: true };

@Injectable()
export class CampaignLifecycleService {
  constructor(private readonly prisma: PrismaService, private readonly outbox: OutboxService) {}

  async update(campaignId: string, dto: UpdateCampaignDto) {
    return this.prisma.$transaction(async (tx) => {
      const campaign = await this.lockCampaign(tx, campaignId);
      if (['DELETED', 'CANCELLED', 'COMPLETED'].includes(campaign.status)) {
        throw new BadRequestException(`Cannot edit a ${campaign.status.toLowerCase()} campaign`);
      }
      if (dto.title !== undefined) {
        if (!dto.title?.trim()) throw new BadRequestException('Campaign name is required');
        const duplicate = await tx.campaign.findFirst({ where: {
          id: { not: campaignId }, brandProfileId: campaign.brandProfileId,
          status: { not: CampaignStatus.DELETED }, title: { equals: dto.title.trim(), mode: 'insensitive' },
        } });
        if (duplicate) throw new BadRequestException('A campaign with this name already exists');
      }
      const value = (key: string) => dto[key] !== undefined ? dto[key] : campaign[key];
      if (value('applicationDeadline') && value('startDate') && new Date(value('applicationDeadline')) >= new Date(value('startDate'))) throw new BadRequestException('Application deadline must be before campaign start date');
      if (value('startDate') && value('endDate') && new Date(value('startDate')) >= new Date(value('endDate'))) throw new BadRequestException('End date must be after start date');
      if (value('maxParticipants') < value('targetParticipants')) throw new BadRequestException('Maximum participants must be at least the target participants');
      const hired = await tx.campaignParticipant.count({ where: { campaignId, status: { not: 'PARTICIPANT_CANCELLED' } } });
      if (value('maxParticipants') < hired) throw new BadRequestException('Maximum participants cannot be less than the existing collaborators');

      const updated = await tx.campaign.update({ where: { id: campaignId }, data: buildCampaignUpdate(dto, campaign), include: relations });
      const changes = campaignChanges(campaign, updated);
      if (changes.length) await this.notify(tx, updated, OUTBOX_EVENTS.CAMPAIGN_UPDATED, changes);
      return updated;
    }, { timeout: 30000 });
  }

  async publish(campaignId: string) {
    return this.prisma.$transaction(async (tx) => {
      const campaign = await this.lockCampaign(tx, campaignId);
      if (campaign.publishedAt && ['OPEN', 'FILLING', 'ACTIVE'].includes(campaign.status)) return campaign;
      if (campaign.status !== CampaignStatus.DRAFT) {
        throw new BadRequestException('Only draft campaigns can be published');
      }
      this.assertPublishable(campaign);
      return tx.campaign.update({
        where: { id: campaignId },
        data: { status: CampaignStatus.OPEN, publishedAt: new Date() },
        include: relations,
      });
    }, { timeout: 30000 });
  }

  private assertPublishable(campaign: Awaited<ReturnType<CampaignLifecycleService['lockCampaign']>>) {
    if (!campaign.title.trim() || !campaign.description?.trim() || !campaign.industry?.trim() || !campaign.objective.some((value) => value.trim())) {
      throw new BadRequestException('Add a campaign name, brief, industry, and objective before publishing');
    }
    if (!campaign.product?.productName?.trim() || !campaign.product.productType?.trim()) {
      throw new BadRequestException('Add the advertised product or service before publishing');
    }
    if (!campaign.platforms.some((value) => value.trim()) || !campaign.deliverables.length ||
        campaign.deliverables.some((item) => !item.type.trim() || item.quantity < 1)) {
      throw new BadRequestException('Select a social platform and add at least one valid deliverable before publishing');
    }
    if (campaign.targetParticipants < 1 || campaign.maxParticipants < campaign.targetParticipants) {
      throw new BadRequestException('Set a valid creator capacity before publishing');
    }
    if (campaign.applicationDeadline) {
      const deadline = new Date(campaign.applicationDeadline);
      if (deadline.getTime() % 86_400_000 === 0) deadline.setUTCHours(23, 59, 59, 999);
      if (deadline.getTime() <= Date.now()) {
        throw new BadRequestException('The application deadline has passed. Choose a new deadline before publishing');
      }
    }

    const model = campaign.budgetPaymentModel;
    const needsFixedFee = model === PaymentModel.FIXED || model === PaymentModel.HYBRID;
    const needsProductValue = model === PaymentModel.BARTER || model === PaymentModel.HYBRID ||
      campaign.product.hasFreeProduct;
    if (needsProductValue && !(Number(campaign.product.freeProductValue) > 0)) {
      throw new BadRequestException('Enter a positive gifted product value before publishing');
    }
    if (model === PaymentModel.BARTER) return;

    const total = Number(campaign.budgetTotalAmount);
    const minimum = Number(campaign.budgetMinPerInfluencer);
    const maximum = Number(campaign.budgetMaxPerInfluencer);
    if (!model || !(total > 0) || (needsFixedFee && !(minimum > 0)) ||
        Math.max(minimum, maximum) > total || (maximum > 0 && maximum < minimum)) {
      throw new BadRequestException('Set a valid budget and per-creator compensation before publishing');
    }
  }

  async complete(campaignId: string) {
    return this.prisma.$transaction(async (tx) => {
      const campaign = await this.lockCampaign(tx, campaignId);
      if (campaign.status === CampaignStatus.COMPLETED) return campaign;
      if (!['ACTIVE', 'FILLING', 'PAUSED'].includes(campaign.status)) {
        throw new BadRequestException('This campaign cannot be completed from its current status');
      }

      const participants = await tx.campaignParticipant.findMany({
        where: { campaignId },
        select: { status: true },
      });
      if (!participants.some((participant) => participant.status === 'PARTICIPANT_COMPLETED') ||
          participants.some((participant) => ['CONFIRMED', 'PARTICIPANT_ACTIVE'].includes(participant.status))) {
        throw new BadRequestException('Complete or cancel the remaining collaborations before closing this campaign');
      }

      const now = new Date();
      const updated = await tx.campaign.update({
        where: { id: campaignId },
        data: { status: CampaignStatus.COMPLETED, completedAt: now, applicationsClosedAt: campaign.applicationsClosedAt ?? now },
        include: relations,
      });
      await tx.campaignOffer.updateMany({
        where: { campaignId, status: 'PENDING' },
        data: { status: 'CANCELLED', respondedAt: now },
      });
      await this.notify(tx, updated, OUTBOX_EVENTS.CAMPAIGN_COMPLETED);
      return updated;
    }, { maxWait: 15000, timeout: 30000 });
  }

  async cancel(campaignId: string) {
    return this.prisma.$transaction(async (tx) => {
      const campaign = await this.lockCampaign(tx, campaignId);
      if (campaign.status === CampaignStatus.CANCELLED) return campaign;
      if (['COMPLETED', 'DELETED'].includes(campaign.status)) {
        throw new BadRequestException('This campaign can no longer be cancelled');
      }
      await this.assertNoReservations(tx, campaignId);
      const now = new Date();
      return tx.campaign.update({
        where: { id: campaignId },
        data: { status: CampaignStatus.CANCELLED, cancelledAt: now, applicationsClosedAt: campaign.applicationsClosedAt ?? now },
        include: relations,
      });
    }, { timeout: 30000 });
  }

  async delete(campaignId: string) {
    return this.prisma.$transaction(async (tx) => {
      const campaign = await this.lockCampaign(tx, campaignId);
      if (campaign.status === CampaignStatus.DELETED) return campaign;
      await this.assertNoReservations(tx, campaignId);
      const updated = await tx.campaign.update({ where: { id: campaignId }, data: { status: CampaignStatus.DELETED, applicationsClosedAt: campaign.applicationsClosedAt ?? new Date() }, include: relations });
      await this.notify(tx, updated, OUTBOX_EVENTS.CAMPAIGN_DELETED);
      return updated;
    }, { timeout: 30000 });
  }

  private async assertNoReservations(tx: Prisma.TransactionClient, campaignId: string) {
    const funded = await tx.campaignParticipant.findFirst({
      where: { campaignId, allocationStatus: 'ALLOCATED' }, select: { id: true },
    });
    if (funded) throw new BadRequestException('Resolve the funded collaborations before cancelling or deleting this campaign');
  }

  private async lockCampaign(tx: Prisma.TransactionClient, id: string) {
    await tx.$queryRaw`SELECT id FROM campaigns WHERE id = ${id} FOR UPDATE`;
    const campaign = await tx.campaign.findUnique({ where: { id }, include: relations });
    if (!campaign) throw new NotFoundException('Campaign not found');
    return campaign;
  }

  private async notify(tx: Prisma.TransactionClient, campaign: Awaited<ReturnType<CampaignLifecycleService['lockCampaign']>>, event: string, changes?: { field: string; before: string; after: string }[]) {
    const applications = await tx.campaignApplication.findMany({ where: { campaignId: campaign.id }, select: { id: true, influencerProfile: { select: { userId: true } } } });
    const participants = await tx.campaignParticipant.findMany({ where: { campaignId: campaign.id, status: { in: ['CONFIRMED', 'PARTICIPANT_ACTIVE'] } }, select: { applicationId: true, influencerProfile: { select: { userId: true } } } });
    const recipients = new Map(applications.map((a) => [a.influencerProfile.userId, a.id]));
    participants.forEach((p) => recipients.set(p.influencerProfile.userId, p.applicationId));
    for (const [influencerUserId, applicationId] of recipients) {
      await this.outbox.enqueue(tx, event, campaign.id, {
        applicationId, campaignId: campaign.id, campaignTitle: campaign.title,
        brandUserId: campaign.brandProfile.userId, brandName: campaign.brandProfile.companyName,
        influencerUserId, actor: 'BRAND', ...(changes ? { changes } : {}),
      });
    }
  }
}
