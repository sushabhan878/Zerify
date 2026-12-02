import { ReviewService } from './review.service';

describe('campaign review ownership', () => {
  let prisma: any, service: ReviewService;
  beforeEach(() => {
    prisma = {
      campaign: { findUnique: jest.fn().mockResolvedValue({ status: 'COMPLETED', brandProfileId: 'brand-profile', brandProfile: { userId: 'brand' }, participants: [{ influencerProfileId: 'creator-profile', influencerProfile: { userId: 'creator' } }] }) },
      user: { findUnique: jest.fn().mockResolvedValue({ role: 'BRAND', brandProfile: { id: 'other-brand' } }) },
      campaignReview: { create: jest.fn() },
    };
    service = new ReviewService(prisma);
  });
  const rating = { questionId: 'question', rating: 5 };
  it('denies a brand reviewing a campaign owned by another brand', async () => {
    await expect(service.submitReview('other-brand', { campaignId: 'campaign', reviewType: 'BRAND_TO_INFLUENCER', revieweeInfluencerId: 'creator-profile', ratings: [rating] })).rejects.toThrow('Only the campaign owner');
    expect(prisma.campaignReview.create).not.toHaveBeenCalled();
  });
  it('denies a creator assigning the review to a different brand', async () => {
    prisma.user.findUnique.mockResolvedValue({ role: 'INFLUENCER', influencer: { id: 'creator-profile' } });
    await expect(service.submitReview('creator', { campaignId: 'campaign', reviewType: 'INFLUENCER_TO_BRAND', revieweeBrandId: 'unrelated-brand', ratings: [rating] })).rejects.toThrow('associated with this campaign');
  });
  it.each([{ ratings: [] }, { ratings: [rating, rating] }])('rejects missing or duplicated ratings', async ({ ratings }) => {
    await expect(service.submitReview('brand', { campaignId: 'campaign', reviewType: 'BRAND_TO_INFLUENCER', ratings })).rejects.toThrow('no duplicate questions');
    expect(prisma.campaign.findUnique).not.toHaveBeenCalled();
  });
});
