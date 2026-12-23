import { ApplicationService } from './application.service';

describe('withdrawn campaign reapplication', () => {
  let service: ApplicationService, tx: any, prisma: any, repository: any;
  beforeEach(() => {
    const previous = { id: 'same-application', status: 'WITHDRAWN' };
    repository = {
      findCampaignById: jest.fn().mockResolvedValue({ id: 'campaign', status: 'OPEN', platforms: ['INSTAGRAM'], brandProfile: { userId: 'brand' } }),
      findApplicationByCampaignAndAccount: jest.fn().mockResolvedValue(previous),
    };
    tx = { $queryRaw: jest.fn(), campaign: { findUniqueOrThrow: jest.fn().mockResolvedValue({ status: 'OPEN' }) },
      campaignApplication: { findUnique: jest.fn().mockResolvedValue(previous), update: jest.fn().mockResolvedValue(previous), create: jest.fn() } };
    prisma = {
      influencerProfile: { findUnique: jest.fn().mockResolvedValue({ id: 'profile', user: { id: 'creator', name: 'Creator' } }) },
      socialAccount: { findFirst: jest.fn().mockResolvedValue({ id: 'social', platform: 'INSTAGRAM' }), findMany: jest.fn() },
      $transaction: jest.fn(fn => fn(tx)),
    };
    service = new ApplicationService(repository, prisma, { enqueue: jest.fn() } as any);
  });
  it('reactivates the same row with new terms and clears withdrawal metadata', async () => {
    await service.applyToCampaign('creator', 'campaign', { socialAccountId: 'social', proposedAmount: 1500 } as any);
    expect(tx.campaignApplication.create).not.toHaveBeenCalled();
    expect(tx.campaignApplication.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'same-application' }, data: expect.objectContaining({ status: 'APPLIED', withdrawnAt: null, reviewNotes: null, proposedAmount: 1500 }),
    }));
  });
  it('rejects an explicitly selected unavailable account without substituting another one', async () => {
    prisma.socialAccount.findFirst.mockResolvedValue(null);
    await expect(service.applyToCampaign('creator', 'campaign', { socialAccountId: 'disconnected-account' }))
      .rejects.toThrow('selected social account is no longer connected');
    expect(prisma.socialAccount.findMany).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
  it('applies the latest application deadline after acquiring the campaign lock', async () => {
    tx.campaign.findUniqueOrThrow.mockResolvedValue({ status: 'OPEN', applicationDeadline: new Date('2020-01-01') });
    await expect(service.applyToCampaign('creator', 'campaign', { socialAccountId: 'social' }))
      .rejects.toThrow('application deadline');
    expect(tx.campaignApplication.update).not.toHaveBeenCalled();
  });
  it('rechecks duplicates after acquiring the campaign lock', async () => {
    tx.campaignApplication.findUnique.mockResolvedValue({ id: 'same-application', status: 'APPLIED' });
    await expect(service.applyToCampaign('creator', 'campaign', { socialAccountId: 'social' } as any)).rejects.toThrow('already applied');
    expect(tx.campaignApplication.update).not.toHaveBeenCalled();
    expect(tx.campaignApplication.create).not.toHaveBeenCalled();
  });
});
