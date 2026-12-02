import { BrandRepository } from '../brand/brand.repository';
import { InfluencerRepository } from './influencer.repository';
import { NetworkService } from './network.service';

describe('public directory privacy and creator isolation', () => {
  it('publishes escrow availability without billing details or account email', async () => {
    const repository = new BrandRepository({ brandProfile: { findMany: jest.fn().mockResolvedValue([
      { id: 'brand', companyName: 'Brand', escrowSetup: { escrowEnabled: true, billingEmail: 'billing@example.com', taxId: 'private' }, user: { id: 'owner', name: 'Owner', email: 'private@example.com', role: 'BRAND' } },
    ]) } } as any);
    const [brand] = await repository.findAllForDiscovery();
    expect(brand.escrowSetup).toEqual({ escrowEnabled: true });
    expect(brand.user).not.toHaveProperty('email');
    expect(brand.companyName).toBe('Brand');
  });
  it('omits phone, birth date and account email from creator discovery', async () => {
    const repository = new InfluencerRepository({ influencerProfile: { findMany: jest.fn().mockResolvedValue([
      { id: 'creator', handle: '@creator', phoneCode: '+91', phoneNumber: 'private', dob: new Date(), hearAboutUs: 'private', user: { id: 'user', name: 'Creator', email: 'private@example.com', role: 'INFLUENCER', socialAccounts: [] } },
    ]) } } as any);
    const [profile] = await repository.findAllForDiscovery();
    expect(profile).not.toHaveProperty('phoneNumber');
    expect(profile).not.toHaveProperty('dob');
    expect(profile.user).not.toHaveProperty('email');
    expect(profile.handle).toBe('@creator');
  });
  it('never resolves another creator when private analytics or network profiles are absent', async () => {
    const first = jest.fn();
    const prisma = { influencerProfile: { findUnique: jest.fn().mockResolvedValue(null), findFirst: first } };
    const repository = new InfluencerRepository(prisma as any);
    await expect(repository.getInfluencerAnalyticsData()).rejects.toThrow('Authentication required');
    await expect(repository.getInfluencerAnalyticsData('missing')).rejects.toThrow('profile not found');
    await expect(new NetworkService(prisma as any).getMyNetwork('missing')).rejects.toThrow('profile not found');
    expect(first).not.toHaveBeenCalled();
  });
});
