import { NetworkService } from './network.service';

describe('network deal counts and actual paid revenue', () => {
  let service: NetworkService, prisma: any, partner: any;
  beforeEach(() => {
    const brandProfile = { id: 'brand', companyName: 'Brand', isOnboardingCompleted: false, user: { name: 'Owner' } };
    partner = { id: 'partner', brandProfileId: 'brand', brandProfile, totalDeals: 10, totalPaid: 99999, relationshipTag: 'PREFERRED', pastCampaignsList: [] };
    prisma = {
      influencerProfile: { findUnique: jest.fn().mockResolvedValue({ id: 'creator' }) },
      campaignParticipant: { findMany: jest.fn().mockResolvedValue([1, 2].map(i => ({ completedAt: new Date(`2026-01-0${i}`), campaign: { brandProfileId: 'brand', title: `Campaign ${i}`, brandProfile } }))) },
      influencerBrandPartner: { findUnique: jest.fn(async () => partner), findMany: jest.fn(async () => [partner]),
        upsert: jest.fn(async ({ update }) => { Object.assign(partner, update); return partner; }) },
      zerifyPayout: { findMany: jest.fn().mockResolvedValue([]) },
    };
    service = new NetworkService(prisma);
  });
  it('keeps repeated reads idempotent and does not count unpaid fees as revenue', async () => {
    await service.getMyNetwork('user');
    const [brand] = await service.getMyNetwork('user');
    expect(brand.totalDeals).toBe(2);
    expect(brand.rawTotalPaid).toBe(0);
    expect(brand.paidByCurrency).toEqual([]);
    expect(brand.relationshipTag).toBe('PREFERRED');
    expect(prisma.zerifyPayout.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { influencerProfileId: 'creator', status: 'COMPLETED' } }));
  });
  it('keeps completed payouts in their actual currencies', async () => {
    prisma.zerifyPayout.findMany.mockResolvedValue([
      { amountMinor: 123450n, currency: 'INR', campaign: { brandProfileId: 'brand' } },
      { amountMinor: 5000n, currency: 'USD', campaign: { brandProfileId: 'brand' } },
    ]);
    const [brand] = await service.getMyNetwork('user');
    expect(brand.paidByCurrency).toEqual([{ currency: 'INR', amount: 1234.5 }, { currency: 'USD', amount: 50 }]);
    expect(brand.rawTotalPaid).toBe(0); // Mixed currencies are never added without conversion.
    expect(brand.totalPaid).toContain('1,234.50');
  });
  it('does not mark an incomplete brand as verified', async () => {
    expect((await service.getMyNetwork('user'))[0].verified).toBe(false);
  });
});
