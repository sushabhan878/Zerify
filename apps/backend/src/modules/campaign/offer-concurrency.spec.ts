import { OfferService } from './offer.service';

describe('pending offer action concurrency', () => {
  let offer: any, tx: any, service: OfferService;
  beforeEach(() => {
    offer = { id: 'offer', campaignId: 'campaign', applicationId: 'application', status: 'PENDING',
      updatedAt: new Date('2026-01-01'), compensationAmount: 1000, compensationCurrency: 'INR',
      termsSnapshot: { isCounterOffer: true, counterBy: 'INFLUENCER' }, application: { status: 'UNDER_REVIEW',
        campaign: { status: 'OPEN', title: 'Launch', brandProfile: { userId: 'brand' } },
        influencerProfile: { userId: 'creator', user: { name: 'Creator' } },
      } };
    tx = { $queryRaw: jest.fn(), campaignOffer: { findUniqueOrThrow: jest.fn().mockResolvedValue(offer), update: jest.fn() }, campaignApplication: { update: jest.fn() } };
    service = new OfferService({ findOfferById: jest.fn().mockResolvedValue(offer) } as any,
      { $transaction: fn => fn(tx) } as any,
      { resolveCollaborationConversation: jest.fn().mockResolvedValue({ id: 'conversation' }) } as any,
      { createSystemMessage: jest.fn() } as any);
  });
  it.each(['decline', 'cancel', 'counter', 'cancel-counter'])('rejects a stale %s after acceptance without writing', async action => {
    tx.campaignOffer.findUniqueOrThrow.mockResolvedValue({ ...offer, status: 'ACCEPTED' });
    const result = action === 'decline' ? service.declineOffer('creator', 'offer')
      : action === 'cancel' ? service.cancelOffer('brand', 'offer')
      : action === 'counter' ? service.counterOffer('creator', 'offer', { proposedAmount: 1500 })
      : service.cancelCounterOffer('creator', 'offer');
    await expect(result).rejects.toThrow('offer has changed');
    expect(tx.campaignOffer.update).not.toHaveBeenCalled();
    expect(tx.campaignApplication.update).not.toHaveBeenCalled();
  });
  it('rejects a stale revision even if the offer remains pending', async () => {
    tx.campaignOffer.findUniqueOrThrow.mockResolvedValue({ ...offer, updatedAt: new Date('2026-01-02') });
    await expect(service.counterOffer('creator', 'offer', { proposedAmount: 1500 })).rejects.toThrow('offer has changed');
  });
  it('updates counter terms and the application in the same transaction', async () => {
    await service.counterOffer('creator', 'offer', { proposedAmount: 1500, proposedCurrency: 'INR' });
    expect(tx.campaignOffer.update).toHaveBeenCalledWith(expect.objectContaining({ data: { termsSnapshot: expect.objectContaining({ counterRate: 1500, counterBy: 'INFLUENCER' }) } }));
    expect(tx.campaignApplication.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: 'UNDER_REVIEW', proposedAmount: 1500 }) }));
  });
});
