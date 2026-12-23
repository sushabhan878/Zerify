import { UserRole } from '@prisma/client';
import { OnboardingService } from './onboarding.service';

it('derives creator setup from persisted account and pitch records', async () => {
  const prisma = {
    influencerProfile: { findUnique: jest.fn().mockResolvedValue({ handle: 'creator', niches: ['Fitness'] }) },
    socialAccount: { findFirst: jest.fn().mockResolvedValue({ id: 'account' }) },
    campaignApplication: { findFirst: jest.fn().mockResolvedValue(null) },
  };
  const service = new OnboardingService(prisma as any);
  await expect(service.progress('creator-user', UserRole.INFLUENCER)).resolves.toEqual({
    role: UserRole.INFLUENCER, profileReady: true, socialConnected: true, firstApplicationSubmitted: false,
  });
  expect(prisma.socialAccount.findFirst).toHaveBeenCalledWith(expect.objectContaining({
    where: { userId: 'creator-user', status: 'CONNECTED' },
  }));
  expect(prisma.campaignApplication.findFirst).toHaveBeenCalledWith(expect.objectContaining({
    where: expect.objectContaining({ influencerProfile: { userId: 'creator-user' } }),
  }));
});

it('recognizes a published campaign regardless of later campaign status', async () => {
  const prisma = {
    brandProfile: { findUnique: jest.fn().mockResolvedValue({ companyName: 'Studio', industry: 'Media' }) },
    campaign: { findFirst: jest.fn().mockResolvedValue({ id: 'campaign' }) },
  };
  const service = new OnboardingService(prisma as any);
  await expect(service.progress('brand-user', UserRole.BRAND)).resolves.toEqual({
    role: UserRole.BRAND, profileReady: true, firstCampaignPublished: true,
  });
  expect(prisma.campaign.findFirst).toHaveBeenCalledWith(expect.objectContaining({
    where: { brandProfile: { userId: 'brand-user' }, publishedAt: { not: null } },
  }));
});
