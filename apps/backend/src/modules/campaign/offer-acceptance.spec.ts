import { CampaignRepository } from './campaign.repository';

describe('offer acceptance transaction', () => {
  const params = { offerId: 'offer', expectedOfferUpdatedAt: new Date('2026-01-01'), campaignId: 'campaign', applicationId: 'application', influencerProfileId: 'profile', socialAccountId: 'social', agreedAmount: 1500, agreedCurrency: 'INR', agreedPaymentModel: 'FIXED', deliverables: [] };
  let tx: any, repository: CampaignRepository;
  beforeEach(() => {
    tx = { $queryRaw: jest.fn(),
      campaign: { findUniqueOrThrow: jest.fn().mockResolvedValue({ status: 'ACTIVE', maxParticipants: 3, targetParticipants: 2, autoCloseWhenFilled: true }), update: jest.fn() },
      campaignOffer: { findUniqueOrThrow: jest.fn().mockResolvedValue({ updatedAt: new Date('2026-01-01'), status: 'PENDING', application: { status: 'OFFER_SENT' } }), update: jest.fn() },
      campaignApplication: { update: jest.fn() }, campaignParticipant: { count: jest.fn().mockResolvedValue(1), create: jest.fn().mockResolvedValue({ id: 'participant' }) },
    };
    repository = new CampaignRepository({ $transaction: fn => fn(tx) } as any);
  });
  it('does not regress an active campaign and closes applications at the target', async () => {
    await repository.acceptOfferAndCreateParticipant(params);
    expect(tx.campaign.update).toHaveBeenCalledWith({ where: { id: 'campaign' }, data: { status: 'ACTIVE', applicationsClosedAt: expect.any(Date) } });
  });
  it('rejects capacity overflow before accepting the offer', async () => {
    tx.campaignParticipant.count.mockResolvedValue(3);
    await expect(repository.acceptOfferAndCreateParticipant(params)).rejects.toThrow('maximum number');
    expect(tx.campaignOffer.update).not.toHaveBeenCalled();
  });
  it('does not accept compensation read before a newer counter offer', async () => {
    tx.campaignOffer.findUniqueOrThrow.mockResolvedValue({ updatedAt: new Date('2026-01-02'), status: 'PENDING', application: { status: 'UNDER_REVIEW' } });
    await expect(repository.acceptOfferAndCreateParticipant(params)).rejects.toThrow('offer terms have changed');
    expect(tx.campaignParticipant.create).not.toHaveBeenCalled();
  });
  it.each(['DECLINED', 'CANCELLED', 'ACCEPTED'])('rechecks the %s offer after locking', async status => {
    tx.campaignOffer.findUniqueOrThrow.mockResolvedValue({ updatedAt: new Date('2026-01-01'), status, application: { status: 'OFFER_SENT' } });
    await expect(repository.acceptOfferAndCreateParticipant(params)).rejects.toThrow('no longer available');
  });
  it('rejects an offer that expired before the transaction acquired its lock', async () => {
    tx.campaignOffer.findUniqueOrThrow.mockResolvedValue({ updatedAt: new Date('2026-01-01'), status: 'PENDING', responseDeadline: new Date(0), application: { status: 'OFFER_SENT' } });
    await expect(repository.acceptOfferAndCreateParticipant(params)).rejects.toThrow('expired');
  });
});
