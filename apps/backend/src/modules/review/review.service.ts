import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { SubmitReviewDto } from './dto/submit-review.dto';
import { CampaignStatus, ParticipantStatus, Prisma, ReviewType, CampaignReviewStatus } from '@prisma/client';

function canReviewCollaboration(campaignStatus: CampaignStatus, participantStatus: ParticipantStatus) {
  if (campaignStatus === CampaignStatus.DELETED) return false;
  return participantStatus === ParticipantStatus.PARTICIPANT_COMPLETED ||
    (participantStatus === ParticipantStatus.PARTICIPANT_ACTIVE &&
      ([CampaignStatus.COMPLETED, CampaignStatus.CANCELLED] as CampaignStatus[]).includes(campaignStatus));
}

@Injectable()
export class ReviewService {
  constructor(private readonly prisma: PrismaService) {}

  async submitReview(userId: string, dto: SubmitReviewDto) {
    if (!dto.ratings?.length || new Set(dto.ratings.map(r => r.questionId)).size !== dto.ratings.length) {
      throw new BadRequestException('Provide at least one rating, with no duplicate questions');
    }
    const campaign = await this.prisma.campaign.findUnique({
      where: { id: dto.campaignId },
      include: {
        brandProfile: true,
        participants: {
          include: { influencerProfile: true },
        },
      },
    });

    if (!campaign) {
      throw new NotFoundException('Campaign not found');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { brandProfile: true, influencer: true },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (dto.reviewType === 'BRAND_TO_INFLUENCER') {
      if (campaign.brandProfile.userId !== userId) {
        throw new ForbiddenException('Only the campaign owner can review its creators');
      }
      if (dto.revieweeBrandId) throw new BadRequestException('A creator review cannot target a brand');
      if (user.role !== 'BRAND') {
        throw new BadRequestException('Only brands can submit BRAND_TO_INFLUENCER reviews');
      }
      if (!dto.revieweeInfluencerId) {
        throw new BadRequestException('revieweeInfluencerId is required for BRAND_TO_INFLUENCER reviews');
      }
      const isParticipant = campaign.participants.some(
        (p) =>
          p.influencerProfileId === dto.revieweeInfluencerId &&
          canReviewCollaboration(campaign.status, p.status),
      );
      if (!isParticipant) {
        throw new BadRequestException('This collaboration is not eligible for review yet');
      }
    }

    if (dto.reviewType === 'INFLUENCER_TO_BRAND') {
      if (dto.revieweeInfluencerId || (dto.revieweeBrandId && dto.revieweeBrandId !== campaign.brandProfileId)) {
        throw new BadRequestException('Review the brand associated with this campaign');
      }
      if (user.role !== 'INFLUENCER') {
        throw new BadRequestException('Only influencers can submit INFLUENCER_TO_BRAND reviews');
      }
      if (!dto.revieweeBrandId) {
        dto.revieweeBrandId = campaign.brandProfileId;
      }
      const isParticipant = campaign.participants.some(
        (p) =>
          p.influencerProfile?.userId === userId &&
          canReviewCollaboration(campaign.status, p.status),
      );
      if (!isParticipant) {
        throw new BadRequestException('This collaboration is not eligible for review yet');
      }
    }

    const existingReview = await this.prisma.campaignReview.findFirst({
      where: {
        campaignId: dto.campaignId,
        reviewerUserId: userId,
        reviewType: dto.reviewType as ReviewType,
        ...(dto.reviewType === 'BRAND_TO_INFLUENCER'
          ? { revieweeInfluencerId: dto.revieweeInfluencerId }
          : { revieweeBrandId: dto.revieweeBrandId }),
      },
    });

    if (existingReview) {
      throw new ConflictException('You have already submitted a review for this campaign');
    }

    const questionIds = dto.ratings.map((r) => r.questionId);
    const questions = await this.prisma.reviewQuestion.findMany({
      where: {
        id: { in: questionIds },
        reviewType: dto.reviewType as ReviewType,
        isActive: true,
      },
    });

    if (questions.length !== dto.ratings.length) {
      throw new BadRequestException('Some question IDs are invalid or inactive');
    }

    const totalRating = dto.ratings.reduce((sum, r) => sum + r.rating, 0);
    const maxPossible = dto.ratings.length * 5;
    const normalizedRating = maxPossible > 0 ? (totalRating / maxPossible) * 5 : 0;
    const overallRating = Math.round(normalizedRating * 100) / 100;

    let review: any;
    try {
      review = await this.prisma.campaignReview.create({
        data: {
          campaignId: dto.campaignId,
          reviewType: dto.reviewType as ReviewType,
          reviewerUserId: userId,
          reviewerBrandId: user.brandProfile?.id || null,
          reviewerInfluencerId: user.influencer?.id || null,
          revieweeInfluencerId: dto.revieweeInfluencerId || null,
          revieweeBrandId: dto.revieweeBrandId || null,
          overallRating,
          comment: dto.comment || null,
          status: CampaignReviewStatus.SUBMITTED,
          submittedAt: new Date(),
          ratings: {
            create: dto.ratings.map((r) => ({
              questionId: r.questionId,
              rating: r.rating,
            })),
          },
        },
        include: {
          ratings: {
            include: { question: true },
          },
        },
      });
    } catch (err: any) {
      if (
        (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') ||
        err?.code === 'P2002'
      ) {
        throw new ConflictException('You have already submitted a review for this collaboration');
      }
      throw err;
    }

    return review;
  }

  async getReviewQuestions(reviewType: 'BRAND_TO_INFLUENCER' | 'INFLUENCER_TO_BRAND') {
    return this.prisma.reviewQuestion.findMany({
      where: {
        reviewType: reviewType as ReviewType,
        isActive: true,
      },
      orderBy: { order: 'asc' },
    });
  }

  async getCampaignReviews(campaignId: string) {
    return this.prisma.campaignReview.findMany({
      where: { campaignId },
      include: {
        ratings: {
          include: { question: true },
        },
        reviewerUser: {
          select: { id: true, name: true },
        },
        revieweeInfluencer: {
          select: { id: true, handle: true, avatarUrl: true },
        },
        revieweeBrand: {
          select: { id: true, companyName: true, logoUrl: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getReviewStatus(campaignId: string, userId: string) {
    const reviews = await this.prisma.campaignReview.findMany({
      where: {
        campaignId,
        reviewerUserId: userId,
      },
      select: { reviewType: true, revieweeInfluencerId: true },
    });

    return {
      hasBrandReview: reviews.some((r) => r.reviewType === 'BRAND_TO_INFLUENCER'),
      reviewedInfluencerIds: reviews.flatMap((review) => review.revieweeInfluencerId ? [review.revieweeInfluencerId] : []),
      hasInfluencerReview: reviews.some((r) => r.reviewType === 'INFLUENCER_TO_BRAND'),
    };
  }

  async getInfluencerReviews(influencerProfileId: string) {
    const [summary, reviews] = await Promise.all([
      this.getInfluencerAverageRating(influencerProfileId),
      this.prisma.campaignReview.findMany({
        where: {
          revieweeInfluencerId: influencerProfileId,
          reviewType: ReviewType.BRAND_TO_INFLUENCER,
          status: CampaignReviewStatus.SUBMITTED,
        },
        orderBy: [{ submittedAt: { sort: 'desc', nulls: 'last' } }, { id: 'desc' }],
        take: 20,
        select: {
          id: true,
          overallRating: true,
          comment: true,
          submittedAt: true,
          reviewerBrand: { select: { companyName: true } },
        },
      }),
    ]);
    return {
      ...summary,
      reviews: reviews.map(({ reviewerBrand, ...review }) => ({
        ...review,
        brandName: reviewerBrand?.companyName ?? null,
      })),
    };
  }

  async getInfluencerAverageRating(influencerProfileId: string) {
    const result = await this.prisma.campaignReview.aggregate({
      where: {
        revieweeInfluencerId: influencerProfileId,
        reviewType: ReviewType.BRAND_TO_INFLUENCER,
        status: CampaignReviewStatus.SUBMITTED,
      },
      _avg: { overallRating: true },
      _count: { id: true },
    });

    return {
      averageRating: result._avg.overallRating || 0,
      totalReviews: result._count.id,
    };
  }

  async getBrandAverageRating(brandProfileId: string) {
    const result = await this.prisma.campaignReview.aggregate({
      where: {
        revieweeBrandId: brandProfileId,
        status: CampaignReviewStatus.SUBMITTED,
      },
      _avg: { overallRating: true },
      _count: { id: true },
    });

    return {
      averageRating: result._avg.overallRating || 0,
      totalReviews: result._count.id,
    };
  }
}
