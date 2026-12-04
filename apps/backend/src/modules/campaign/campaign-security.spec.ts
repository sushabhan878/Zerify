import { ApplicationService } from './application.service';
import { OfferService } from './offer.service';
import { CampaignService } from './campaign.service';

describe('campaign resource authorization', () => {
  let repository: any, prisma: any, application: any, applications: ApplicationService, offers: OfferService;
  beforeEach(() => {
    application = { id: 'app', status: 'APPLIED', campaign: { id: 'campaign', status: 'OPEN', brandProfile: { userId: 'brand' } }, influencerProfile: { userId: 'creator' } };
    repository = { findApplicationById: jest.fn().mockResolvedValue(application),
      findOfferById: jest.fn().mockResolvedValue({ id: 'offer', application }),
      listApplicationsForCampaign: jest.fn().mockResolvedValue([]), listOffersForCampaign: jest.fn().mockResolvedValue([]) };
    prisma = { campaign: { findUnique: jest.fn().mockResolvedValue(application.campaign) },
      campaignApplication: { findUnique: jest.fn().mockResolvedValue(null) }, $transaction: jest.fn() };
    applications = new ApplicationService(repository, prisma, {} as any);
    offers = new OfferService(repository, prisma, {} as any, {} as any);
  });
  it('limits application details to the owner and assigned creator', async () => {
    await expect(applications.getApplicationDetails('app', 'stranger')).rejects.toThrow('cannot view');
    await expect(applications.getApplicationDetails('app', 'brand')).resolves.toBe(application);
    await expect(applications.getApplicationDetails('app', 'creator')).resolves.toBe(application);
  });
  it.each(['review', 'shortlist', 'reject'])('denies unauthorized %s before a write', async action => {
    const method = applications[`${action}Application`].bind(applications);
    await expect(method('app', 'stranger')).rejects.toThrow('Only the campaign owner');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
  it('denies campaign application/offer lists to unrelated users', async () => {
    await expect(applications.listApplicationsForCampaign('campaign', 'creator')).rejects.toThrow('Only the campaign owner');
    await expect(offers.listOffersForCampaign('campaign', 'creator')).rejects.toThrow('Only the campaign owner');
    expect(repository.listApplicationsForCampaign).not.toHaveBeenCalled();
    expect(repository.listOffersForCampaign).not.toHaveBeenCalled();
    await expect(offers.listOffersForCampaign('campaign', 'brand')).resolves.toEqual([]);
  });
  it('limits offer detail to both intended parties', async () => {
    await expect(offers.getOfferDetails('offer', 'stranger')).rejects.toThrow('cannot view');
    await expect(offers.getOfferDetails('offer', 'brand')).resolves.toHaveProperty('id', 'offer');
    await expect(offers.getOfferDetails('offer', 'creator')).resolves.toHaveProperty('id', 'offer');
  });
  it.each(['OFFER_ACCEPTED', 'WITHDRAWN', 'REJECTED'])('blocks review of a terminal %s application under the lock', async status => {
    prisma.$transaction.mockImplementation(fn => fn({ $queryRaw: jest.fn(), campaignApplication: { findUniqueOrThrow: jest.fn().mockResolvedValue({ status }) } }));
    await expect(applications.shortlistApplication('app', 'brand')).rejects.toThrow('no longer accepting changes');
  });
  it('returns only public information and the requesting creator participation', async () => {
    const campaign = { ...application.campaign, brandProfile: { userId: 'brand', id: 'bp', companyName: 'Brand', escrowSetup: { billingEmail: 'private@example.com' }, user: { email: 'private@example.com' } },
      applications: [{ proposedAmount: 500 }], participants: [{ influencerProfile: { userId: 'creator' } }, { influencerProfile: { userId: 'other' } }] };
    repository.findCampaignById = jest.fn().mockResolvedValue(campaign);
    const service = new CampaignService(repository, prisma, {} as any, { reserveForStart: jest.fn() } as any);
    const publicView = await service.getCampaignDetails('campaign');
    expect(publicView.applications).toEqual([]);
    expect(publicView.participants).toEqual([]);
    expect(publicView.brandProfile).not.toHaveProperty('escrowSetup');
    expect(publicView.brandProfile).not.toHaveProperty('user');
    expect((await service.getCampaignDetails('campaign', 'creator')).participants).toHaveLength(1);
    expect(await service.getCampaignDetails('campaign', 'brand')).toBe(campaign);
    campaign.status = 'DRAFT';
    await expect(service.getCampaignDetails('campaign')).rejects.toThrow('Campaign not found');
  });
  it.each(['DRAFT', 'COMPLETED', 'CANCELLED', 'DELETED'])('does not start a %s campaign', async status => {
    const update = jest.fn();
    prisma.$transaction.mockImplementation(fn => fn({ $queryRaw: jest.fn(), campaign: { findUnique: jest.fn().mockResolvedValue({ status }), update } }));
    await expect(new CampaignService(repository, prisma, {} as any, { reserveForStart: jest.fn() } as any).startCampaign('campaign')).rejects.toThrow('Cannot start');
    expect(update).not.toHaveBeenCalled();
  });
  it('advances only active assignments when starting a campaign', async () => {
    const active = jest.fn().mockResolvedValue([{ id: 'active' }]);
    const updateDeliverables = jest.fn();
    prisma.$transaction.mockImplementation(fn => fn({ $queryRaw: jest.fn(),
      campaign: { findUnique: jest.fn().mockResolvedValue({ status: 'OPEN' }), update: jest.fn() },
      campaignParticipant: { updateMany: jest.fn(), findMany: active }, participantDeliverable: { updateMany: updateDeliverables },
    }));
    await new CampaignService(repository, prisma, {} as any, { reserveForStart: jest.fn() } as any).startCampaign('campaign');
    expect(active).toHaveBeenCalledWith(expect.objectContaining({ where: { campaignId: 'campaign', status: 'PARTICIPANT_ACTIVE' } }));
    expect(updateDeliverables).toHaveBeenCalledWith(expect.objectContaining({ where: { participantId: { in: ['active'] }, status: 'PENDING' } }));
  });
});
