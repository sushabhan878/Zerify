import { Injectable, NotFoundException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class NetworkService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveInfluencerProfileId(userId?: string): Promise<string> {
    if (!userId) throw new UnauthorizedException('Authentication required');
    if (userId) {
      const profile = await this.prisma.influencerProfile.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (profile) return profile.id;
    }
    throw new NotFoundException('Influencer profile not found');
  }

  async getMyNetwork(userId?: string) {
    const influencerProfileId = await this.resolveInfluencerProfileId(userId);

    // Auto-sync completed campaign participants into InfluencerBrandPartner
    await this.syncCompletedCampaignsToNetwork(influencerProfileId);

    const partners = await (this.prisma as any).influencerBrandPartner.findMany({
      where: { influencerProfileId },
      include: {
        brandProfile: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
              },
            },
          },
        },
      },
      orderBy: { lastWorked: 'desc' },
    });

    const payouts = await this.prisma.zerifyPayout.findMany({
      where: { influencerProfileId, status: 'COMPLETED' },
      select: { amountMinor: true, currency: true, campaign: { select: { brandProfileId: true } } },
    });
    const paidByBrand = new Map<string, Map<string, bigint>>();
    for (const payout of payouts) {
      const brandId = payout.campaign?.brandProfileId;
      if (!brandId) continue;
      const totals = paidByBrand.get(brandId) || new Map<string, bigint>();
      totals.set(payout.currency, (totals.get(payout.currency) || 0n) + payout.amountMinor);
      paidByBrand.set(brandId, totals);
    }
    return partners.map((partner: any) => {
      const paidByCurrency = [...(paidByBrand.get(partner.brandProfileId) || new Map<string, bigint>())].map(([currency, minor]) => {
        const decimals = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits;
        return { currency, amount: Number(minor) / 10 ** decimals };
      });
      return {
        id: partner.id, brandProfileId: partner.brandProfileId,
        name: partner.brandProfile?.companyName || partner.brandProfile?.user?.name || 'Partner Brand',
        industry: partner.brandProfile?.industry || 'Consumer & Lifestyle', logoUrl: partner.brandProfile?.logoUrl,
        website: partner.brandProfile?.website, location: partner.brandProfile?.location,
        totalDeals: partner.totalDeals, paidByCurrency,
        totalPaid: paidByCurrency.length ? paidByCurrency.map(p => new Intl.NumberFormat('en-IN', { style: 'currency', currency: p.currency }).format(p.amount)).join(' · ') : '₹0.00',
        rawTotalPaid: paidByCurrency.length === 1 ? paidByCurrency[0].amount : 0,
        paidCurrency: paidByCurrency.length === 1 ? paidByCurrency[0].currency : 'INR',
        lastWorked: partner.lastWorked ? new Date(partner.lastWorked).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : 'Recent',
        contactPerson: partner.contactPerson || partner.brandProfile?.user?.name || 'Brand Partnerships Lead',
        contactRole: partner.contactRole || 'Influencer Marketing Manager',
        verified: Boolean(partner.brandProfile?.isOnboardingCompleted), relationshipTag: partner.relationshipTag,
        rating: partner.rating || 5.0, notes: partner.notes, pastCampaignsList: partner.pastCampaignsList || [],
      };
    });
  }

  async updateRelationshipTag(userId: string | undefined, partnerId: string, relationshipTag: string) {
    const influencerProfileId = await this.resolveInfluencerProfileId(userId);
    const partner = await (this.prisma as any).influencerBrandPartner.findUnique({
      where: { id: partnerId },
    });

    if (!partner || partner.influencerProfileId !== influencerProfileId) {
      throw new NotFoundException('Brand partner network entry not found');
    }

    return (this.prisma as any).influencerBrandPartner.update({
      where: { id: partnerId },
      data: { relationshipTag },
    });
  }

  private async syncCompletedCampaignsToNetwork(influencerProfileId: string) {
    const completed = await this.prisma.campaignParticipant.findMany({
      where: { influencerProfileId, status: 'PARTICIPANT_COMPLETED' },
      include: { campaign: { include: { brandProfile: { include: { user: { select: { name: true } } } } } } },
    });
    const grouped = new Map<string, typeof completed>();
    for (const participant of completed) {
      const brandId = participant.campaign.brandProfileId;
      grouped.set(brandId, [...(grouped.get(brandId) || []), participant]);
    }
    for (const [brandProfileId, participants] of grouped) {
      const where = { influencerProfileId_brandProfileId: { influencerProfileId, brandProfileId } };
      const existing = await this.prisma.influencerBrandPartner.findUnique({ where });
      const tag = existing?.relationshipTag === 'PREFERRED' ? 'PREFERRED' : participants.length >= 2 ? 'REPEAT_SPONSOR' : 'COMPLETED';
      const data = {
        // Paid revenue comes from currency-specific completed payouts, never this legacy cache.
        totalDeals: participants.length, totalPaid: 0,
        lastWorked: new Date(Math.max(...participants.map(p => (p.completedAt || p.joinedAt).getTime()))),
        pastCampaignsList: participants.map(p => p.campaign.title), relationshipTag: tag,
      };
      await this.prisma.influencerBrandPartner.upsert({ where, update: data, create: {
        ...data, influencerProfileId, brandProfileId,
        contactPerson: participants[0].campaign.brandProfile.user?.name || 'Brand Partnerships Lead',
        contactRole: 'Brand Partnerships Lead',
      } });
    }
  }
}
