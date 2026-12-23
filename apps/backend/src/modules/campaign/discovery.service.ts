import { APPLICATION_CAMPAIGN_STATES, campaignApplicationAvailability } from './campaign-application-availability';
import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import { ReadCacheService } from '../../common/cache/read-cache.service';
import { CampaignRepository } from './campaign.repository';
import { DiscoverCampaignsQueryDto, CampaignSortOption } from './dto/discover-campaigns-query.dto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class DiscoveryService {
  constructor(
    private readonly repository: CampaignRepository,
    private readonly prisma: PrismaService,
    @Optional() private readonly cache?: ReadCacheService,
  ) {}

  async discoverCampaigns(query: DiscoverCampaignsQueryDto, userId?: string) {
    const page = Math.max(1, Math.floor(Number(query.page) || 1));
    const limit = Math.min(50, Math.max(1, Math.floor(Number(query.limit) || 10)));
    const skip = (page - 1) * limit;

    const andConditions: Prisma.CampaignWhereInput[] = [];
    if (query.search) {
      andConditions.push({
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          { description: { contains: query.search, mode: 'insensitive' } },
          { brandProfile: { companyName: { contains: query.search, mode: 'insensitive' } } },
          { industry: { contains: query.search, mode: 'insensitive' } },
          { product: { productName: { contains: query.search, mode: 'insensitive' } } },
          { deliverables: { some: { type: { contains: query.search, mode: 'insensitive' } } } },
        ],
      });
    }
    if (query.industries?.length) {
      andConditions.push({
        OR: query.industries.flatMap((industry) => [
          { industry: { contains: industry, mode: 'insensitive' as const } },
          { objective: { has: industry } },
        ]),
      });
    } else if (query.category && query.category !== 'All') {
      andConditions.push({
        OR: [
          { objective: { has: query.category } },
          { industry: { contains: query.category, mode: 'insensitive' } },
        ],
      });
    } else if (query.objective) {
      andConditions.push({ objective: { has: query.objective } });
    }
    if (query.verifiedOnly) {
      andConditions.push({ requirement: { is: { verifiedOnly: true } } });
    }

    if (query.deliverableTypes?.length) {
      andConditions.push({
        deliverables: { some: { OR: query.deliverableTypes.map((type) => ({ type: { contains: type, mode: 'insensitive' } })) } },
      });
    }
    if (query.verifiedBrandsOnly) {
      andConditions.push({ brandProfile: { billingProfiles: {
        some: { gstRegistrations: { some: { internalVerificationStatus: 'VERIFIED' } } },
      } } });
    }
    if (query.fundedOnly) andConditions.push({ finance: { is: { isFunded: true } } });
    if (query.country) {
      andConditions.push({ requirement: { is: { targetCountries: { has: query.country } } } });
    }
    if (query.minFollowers !== undefined || query.maxFollowers !== undefined) {
      andConditions.push({ requirement: { is: { minFollowers: { gte: query.minFollowers, lte: query.maxFollowers } } } });
    }

    const where: Prisma.CampaignWhereInput = {
      status: { in: APPLICATION_CAMPAIGN_STATES },
      id: query.ids ? { in: query.ids } : undefined,
      budgetCurrency: query.budgetCurrency,
      budgetPaymentModel: query.paymentModels?.length ? { in: query.paymentModels } : query.paymentModel,
      ...(andConditions.length > 0 ? { AND: andConditions } : {}),
      platforms:
        query.platform && query.platform !== 'All Platforms' && query.platform !== 'All'
          ? {
              hasSome: [
                query.platform.toUpperCase(),
                query.platform,
                query.platform.toLowerCase(),
                query.platform.toLowerCase() === 'twitter' ? 'X' : '',
              ].filter(Boolean),
            }
          : undefined,
      ...(query.minBudget !== undefined || query.maxBudget !== undefined
        ? {
            budgetTotalAmount: {
              gte: query.minBudget !== undefined ? Number(query.minBudget) : undefined,
              lte: query.maxBudget !== undefined ? Number(query.maxBudget) : undefined,
            },
          }
        : {}),
    };

    // Sort order
    let orderBy: Prisma.CampaignOrderByWithRelationInput = { createdAt: 'desc' };
    switch (query.sort) {
      case CampaignSortOption.HIGHEST_BUDGET:
        orderBy = { budgetTotalAmount: { sort: 'desc', nulls: 'last' } };
        break;
      case CampaignSortOption.LOWEST_BUDGET:
        orderBy = { budgetTotalAmount: { sort: 'asc', nulls: 'last' } };
        break;
      case CampaignSortOption.DEADLINE:
        orderBy = { applicationDeadline: 'asc' };
        break;
      case CampaignSortOption.NEWEST:
      default:
        orderBy = { createdAt: 'desc' };
        break;
    }

    const loadPage = (offset: number, take: number) => {
      const options = { where, orderBy: [orderBy, { id: 'asc' as const }], skip: offset, take };
      const load = () => this.repository.discoverCampaigns(options);
      return this.cache ? this.cache.wrap(`campaign:discovery:${JSON.stringify(options)}`, load, 30_000) : load();
    };

    // If userId provided, calculate user-specific match info
    let influencerProfile: any = null;
    let socialAccounts: any[] = [];
    if (userId) {
      influencerProfile = await this.prisma.influencerProfile.findUnique({
        where: { userId },
      });
      if (influencerProfile) {
        socialAccounts = await this.prisma.socialAccount.findMany({
          where: { userId },
        });
      }
    }

    type DiscoveryRow = Awaited<ReturnType<CampaignRepository['discoverCampaigns']>>['campaigns'][number];
    const decorate = ({ finance, brandProfile, ...campaign }: DiscoveryRow) => {
      const { billingProfiles, ...brand } = brandProfile ?? {};
      const match = this.evaluateEligibility(campaign, influencerProfile, socialAccounts);
      return {
        ...campaign,
        brandProfile: brand,
        applicationAvailability: campaignApplicationAvailability(campaign),
        isVerifiedBrand: Boolean(billingProfiles?.length),
        isEscrowFunded: finance?.isFunded === true,
        eligibility: match.eligibility,
        matchScore: match.score,
        matchReasons: match.reasons,
      };
    };

    const matchSort = query.sort === CampaignSortOption.BEST_MATCH || query.sort === CampaignSortOption.MOST_RELEVANT;
    const personalized = Boolean(matchSort || query.eligibleOnly || query.minMatchScore);
    if (!personalized) {
      const { campaigns, total } = await loadPage(skip, limit);
      return { campaigns: campaigns.map(decorate), pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
    }

    // Scoring is creator-specific. Rank and filter candidates before slicing,
    // while the shared directory cache contains only bounded batches.
    const batchSize = 50;
    const matches: ReturnType<typeof decorate>[] = [];
    for (let offset = 0; ; offset += batchSize) {
      const { campaigns, total } = await loadPage(offset, batchSize);
      for (const row of campaigns) {
        const campaign = decorate(row);
        if ((!query.eligibleOnly || campaign.eligibility === 'ELIGIBLE') && campaign.matchScore >= (query.minMatchScore ?? 0)) {
          matches.push(campaign);
        }
      }
      if (!campaigns.length || offset + batchSize >= total) break;
    }
    if (matchSort) matches.sort((a, b) => b.matchScore - a.matchScore);
    return {
      campaigns: matches.slice(skip, skip + limit),
      pagination: { page, limit, total: matches.length, totalPages: Math.ceil(matches.length / limit) },
    };
  }

  async checkEligibility(campaignId: string, userId: string) {
    const campaign = await this.repository.findCampaignById(campaignId);
    if (!campaign) {
      throw new NotFoundException('Campaign not found');
    }

    const influencerProfile = await this.prisma.influencerProfile.findUnique({
      where: { userId },
    });

    const socialAccounts = await this.prisma.socialAccount.findMany({
      where: { userId },
    });

    return this.evaluateEligibility(campaign, influencerProfile, socialAccounts);
  }

  private evaluateEligibility(campaign: any, influencerProfile: any, socialAccounts: any[]) {
    const connectedAccounts = (socialAccounts || []).filter(
      (a) => !a.status || a.status === 'CONNECTED',
    );
    if (!influencerProfile || connectedAccounts.length === 0) {
      return {
        eligibility: 'NOT_ELIGIBLE',
        score: 0,
        reasons: [
          {
            criterion: 'Profile',
            result: 'NOT_MATCHED',
            details: 'Connect at least one social account to verify campaign eligibility',
          },
        ],
      };
    }

    const req = (campaign.requirement as any) || (campaign.requirements as any) || {};
    const socialReq = req.social || req;
    const minFollowers = req.minFollowers || socialReq.minFollowers;
    const reasons: any[] = [];
    let matchedCount = 0;
    let totalCriteria = 0;

    // Follower check
    if (minFollowers) {
      totalCriteria++;
      const maxFollowers = Math.max(
        ...connectedAccounts.map((a) => Number(a.followerCount ?? a.followersCount ?? 0)),
        0,
      );
      if (maxFollowers >= minFollowers) {
        matchedCount++;
        reasons.push({
          criterion: 'Followers',
          result: 'MATCHED',
          details: `Top account has ${maxFollowers.toLocaleString()} followers (min ${minFollowers.toLocaleString()})`,
        });
      } else {
        reasons.push({
          criterion: 'Followers',
          result: 'NOT_MATCHED',
          details: `Top account has ${maxFollowers.toLocaleString()} followers (min required: ${minFollowers.toLocaleString()})`,
        });
      }
    }

    // Platform check
    if (campaign.platforms && campaign.platforms.length > 0) {
      totalCriteria++;
      const userPlatforms = connectedAccounts.map((a) => a.platform);
      const hasPlatform = campaign.platforms.some((p: string) => userPlatforms.includes(p as any));
      if (hasPlatform) {
        matchedCount++;
        reasons.push({
          criterion: 'Platforms',
          result: 'MATCHED',
          details: `You have accounts on supported platforms`,
        });
      } else {
        reasons.push({
          criterion: 'Platforms',
          result: 'NOT_MATCHED',
          details: `Required platforms: ${campaign.platforms.join(', ')}`,
        });
      }
    }

    // Niche check
    const campaignCategories: string[] =
      (Array.isArray(campaign.categories) && campaign.categories.length > 0
        ? campaign.categories
        : Array.isArray(campaign.objective) && campaign.objective.length > 0
          ? campaign.objective
          : campaign.industry
            ? [campaign.industry]
            : []);
    if (campaignCategories.length > 0) {
      totalCriteria++;
      const niches = influencerProfile.niches || [];
      const hasOverlap = campaignCategories.some((c: string) =>
        niches.some((n: string) => n.toLowerCase().includes(c.toLowerCase()) || c.toLowerCase().includes(n.toLowerCase())),
      );
      if (hasOverlap) {
        matchedCount++;
        reasons.push({
          criterion: 'Category Focus',
          result: 'MATCHED',
          details: `Your content niche matches campaign focus`,
        });
      } else {
        reasons.push({
          criterion: 'Category Focus',
          result: 'PARTIAL',
          details: `Niches differ slightly, but application allowed`,
        });
      }
    }

    const score = totalCriteria > 0 ? Math.round((matchedCount / totalCriteria) * 100) : 90;
    let eligibility = 'ELIGIBLE';
    if (score < 40) eligibility = 'NOT_ELIGIBLE';
    else if (score < 75) eligibility = 'PARTIALLY_ELIGIBLE';

    return {
      eligibility,
      score,
      reasons,
    };
  }
}
