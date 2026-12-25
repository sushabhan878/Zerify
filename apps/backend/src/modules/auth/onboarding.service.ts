import { Injectable } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class OnboardingService {
  constructor(private readonly prisma: PrismaService) {}

  async progress(userId: string, role: UserRole) {
    if (role === UserRole.BRAND) {
      const [profile, campaign] = await Promise.all([
        this.prisma.brandProfile.findUnique({
          where: { userId },
          select: { companyName: true, industry: true },
        }),
        this.prisma.campaign.findFirst({
          where: { brandProfile: { userId }, publishedAt: { not: null } },
          select: { id: true },
        }),
      ]);
      return {
        role,
        profileReady: Boolean(profile?.companyName?.trim() && profile?.industry?.trim()),
        firstCampaignPublished: Boolean(campaign),
      };
    }

    if (role === UserRole.INFLUENCER) {
      const [profile, socialAccount, application] = await Promise.all([
        this.prisma.influencerProfile.findUnique({
          where: { userId },
          select: { handle: true, niches: true },
        }),
        this.prisma.socialAccount.findFirst({
          where: { userId, status: 'CONNECTED' },
          select: { id: true },
        }),
        this.prisma.campaignApplication.findFirst({
          where: {
            influencerProfile: { userId },
            OR: [{ reviewNotes: null }, { reviewNotes: { not: 'DIRECT_INVITE' } }],
          },
          select: { id: true },
        }),
      ]);
      return {
        role,
        profileReady: Boolean(profile?.handle?.trim() && profile?.niches.length),
        socialConnected: Boolean(socialAccount),
        firstApplicationSubmitted: Boolean(application),
      };
    }

    return { role };
  }
}
