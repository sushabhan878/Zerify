import { BadRequestException, ConflictException } from '@nestjs/common';
import { CampaignStatus, OfferStatus, ParticipantStatus, SocialPlatform } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ReviewService } from '../src/modules/review/review.service';
import { DiscoveryService } from '../src/modules/campaign/discovery.service';
import { DiscoverCampaignsQueryDto } from '../src/modules/campaign/dto/discover-campaigns-query.dto';
import { CreateApplicationDto } from '../src/modules/campaign/dto/create-application.dto';
import { CreateOfferDto } from '../src/modules/campaign/dto/create-offer.dto';
import { OfferService } from '../src/modules/campaign/offer.service';
import { ParticipantService } from '../src/modules/campaign/participant.service';
import { detectMediaType, normalizeSocialUrl } from '../src/modules/campaign/deliverable-rules';
import { UpdateInfluencerProfileDto } from '../src/modules/influencer/dto/update-profile.dto';
import { InfluencerService } from '../src/modules/influencer/influencer.service';

describe('Campaign, Review, Discovery, Offer & Influencer Audit (Bugs 055, 058, 059, 060)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('ReviewService privacy & multi-creator support (Bug 058)', () => {
    it('strips reviewer email addresses from getCampaignReviews and handles P2002 as ConflictException', async () => {
      const prisma: any = {
        campaignReview: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'rev-1',
              overallRating: 5,
              reviewerUser: { id: 'u-1', name: 'Alice' },
            },
          ]),
          findFirst: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockRejectedValue({ code: 'P2002' }),
        },
        campaign: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'camp-1',
            status: CampaignStatus.COMPLETED,
            brandProfileId: 'bp-1',
            brandProfile: { userId: 'brand-1' },
            participants: [
              {
                influencerProfileId: 'inf-2',
                status: ParticipantStatus.PARTICIPANT_COMPLETED,
                influencerProfile: { userId: 'creator-2' },
              },
            ],
          }),
        },
        user: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'brand-1',
            role: 'BRAND',
            brandProfile: { id: 'bp-1' },
          }),
        },
        reviewQuestion: {
          findMany: jest.fn().mockResolvedValue([{ id: 'q1', isActive: true }]),
        },
      };

      const service = new ReviewService(prisma);
      await service.getCampaignReviews('camp-1');
      const selectArg = prisma.campaignReview.findMany.mock.calls[0][0].include.reviewerUser.select;
      expect(selectArg.email).not.toBe(true);

      await expect(
        service.submitReview('brand-1', {
          campaignId: 'camp-1',
          reviewType: 'BRAND_TO_INFLUENCER',
          revieweeInfluencerId: 'inf-2',
          ratings: [{ questionId: 'q1', rating: 5 }],
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('blocks reviewing a PARTCIPANT_CANCELLED collaboration', async () => {
      const prisma: any = {
        campaign: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'camp-1',
            status: CampaignStatus.COMPLETED,
            brandProfileId: 'bp-1',
            brandProfile: { userId: 'brand-1' },
            participants: [
              {
                influencerProfileId: 'inf-cancelled',
                status: ParticipantStatus.PARTICIPANT_CANCELLED,
                influencerProfile: { userId: 'creator-cancelled' },
              },
            ],
          }),
        },
        user: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'brand-1',
            role: 'BRAND',
            brandProfile: { id: 'bp-1' },
          }),
        },
        reviewQuestion: {
          findMany: jest.fn().mockResolvedValue([{ id: 'q1', isActive: true }]),
        },
      };
      const service = new ReviewService(prisma);
      await expect(
        service.submitReview('brand-1', {
          campaignId: 'camp-1',
          reviewType: 'BRAND_TO_INFLUENCER',
          revieweeInfluencerId: 'inf-cancelled',
          ratings: [{ questionId: 'q1', rating: 5 }],
        }),
      ).rejects.toThrow();
    });
  });

  describe('DiscoveryService search/category combination & DTO safety (Bug 059)', () => {
    it('preserves both search and category filters and clamps pagination', async () => {
      const repo: any = {
        discoverCampaigns: jest.fn().mockResolvedValue({ campaigns: [], total: 0 }),
      };
      const prisma: any = {};
      const discovery = new DiscoveryService(repo, prisma);

      const queryDto = plainToInstance(DiscoverCampaignsQueryDto, {
        search: 'skincare',
        category: 'Beauty',
        page: -3,
        limit: 500,
        verifiedOnly: 'false',
      });
      expect(queryDto.verifiedOnly).toBe(false);

      await discovery.discoverCampaigns(queryDto);
      const findArgs = repo.discoverCampaigns.mock.calls[0][0];
      expect(findArgs.skip).toBe(0);
      expect(findArgs.take).toBeLessThanOrEqual(50);
      const serializedWhere = JSON.stringify(findArgs.where);
      expect(serializedWhere).toContain('skincare');
      expect(serializedWhere).toContain('Beauty');
    });

    it('returns NOT_ELIGIBLE when user has no influencer profile or connected social accounts', async () => {
      const prisma: any = {
        user: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'u-1',
            influencer: {
              id: 'inf-1',
              socialAccounts: [
                {
                  platform: SocialPlatform.INSTAGRAM,
                  status: 'DISCONNECTED',
                  followersCount: 100000,
                },
              ],
            },
          }),
        },
      };
      const discovery = new DiscoveryService({} as any, prisma);
      const eligibility = (discovery as any).evaluateEligibility(
        {
          requirement: { minFollowers: 1000 },
          platforms: [SocialPlatform.INSTAGRAM],
        },
        { id: 'inf-1' },
        [
          {
            platform: SocialPlatform.INSTAGRAM,
            status: 'DISCONNECTED',
            followersCount: 100000,
          },
        ],
      );
      expect(eligibility.eligibility).not.toBe('ELIGIBLE');
    });
  });

  describe('OfferService counter-rate consistency & Participant guards (Bug 059)', () => {
    it('applies brand counter-offer compensationAmount when accepted by the creator', async () => {
      const now = new Date();
      let capturedUpdate: any;
      const offerRecord: any = {
        id: 'off-1',
        campaignId: 'camp-1',
        status: OfferStatus.PENDING,
        compensationAmount: 500,
        compensationCurrency: 'USD',
        compensationPaymentModel: 'FIXED',
        updatedAt: now,
        responseDeadline: new Date(Date.now() + 86_400_000),
        termsSnapshot: {},
        application: {
          id: 'app-1',
          status: 'OFFER_SENT',
          campaignId: 'camp-1',
          socialAccountId: 'sa-1',
          influencerProfileId: 'inf-1',
          campaign: {
            id: 'camp-1',
            title: 'Spring Drop',
            status: CampaignStatus.OPEN,
            brandProfileId: 'bp-1',
            brandProfile: { userId: 'brand-1' },
            maxParticipants: 5,
            currentParticipants: 0,
            startDate: null,
            endDate: null,
          },
          influencerProfile: { userId: 'creator-1', id: 'inf-1' },
        },
      };

      const prisma: any = {
        $transaction: jest.fn(async (fn) => {
          const tx: any = {
            $queryRaw: jest.fn().mockResolvedValue([]),
            campaignOffer: {
              findUniqueOrThrow: jest.fn().mockResolvedValue(offerRecord),
              update: jest.fn(async ({ data }) => {
                capturedUpdate = data;
                return { ...offerRecord, ...data };
              }),
              updateMany: jest.fn(),
            },
            campaignApplication: {
              update: jest.fn(),
              updateMany: jest.fn(),
            },
            campaignParticipant: {
              findUnique: jest.fn().mockResolvedValue(null),
              create: jest.fn(async ({ data }) => ({ id: 'part-1', ...data })),
            },
            campaign: { update: jest.fn() },
            participantDeliverable: { findMany: jest.fn().mockResolvedValue([]), createMany: jest.fn() },
            deliverableEvent: { createMany: jest.fn() },
            campaignDeliverable: { findMany: jest.fn().mockResolvedValue([]) },
            conversation: { findFirst: jest.fn().mockResolvedValue(null) },
          };
          return fn(tx);
        }),
      };

      const repo: any = { findOfferById: jest.fn().mockResolvedValue(offerRecord) };
      const offerService = new OfferService(
        repo,
        prisma,
        { resolveCollaborationConversation: jest.fn().mockResolvedValue({ id: 'conv-1' }) } as any,
        { createSystemMessage: jest.fn() } as any,
      );

      await offerService.counterOffer('brand-1', 'off-1', {
        proposedAmount: 750,
        proposedCurrency: 'USD',
      });

      expect(capturedUpdate.compensationAmount).toBe(750);
    });

    it('rejects cancelling an already PARTICIPANT_COMPLETED collaborator', async () => {
      const prisma = {
        campaignParticipant: {
          findUnique: jest.fn().mockResolvedValue({
            campaignId: 'campaign-1', campaign: { brandProfile: { userId: 'brand-1' } },
          }),
        },
        $transaction: jest.fn(async (run) => run({
          $queryRaw: jest.fn(),
          campaignParticipant: {
            findUniqueOrThrow: jest.fn().mockResolvedValue({ status: ParticipantStatus.PARTICIPANT_COMPLETED }),
          },
        })),
      };
      const participantService = new ParticipantService({} as any, prisma as any, {} as any, {} as any);
      await expect(
        participantService.cancelParticipant('brand-1', 'part-1'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Deliverable rules & Influencer/Campaign DTO validation (Bugs 055 & 059)', () => {
    it('does not classify HEIC image ftyp headers as video/mp4 and normalizes Threads URLs', () => {
      const heicHeader = Buffer.from([
        0x00, 0x00, 0x00, 0x18,
        0x66, 0x74, 0x79, 0x70, // ftyp
        0x68, 0x65, 0x69, 0x63, // heic
      ]);
      expect(detectMediaType(heicHeader)).not.toBe('video/mp4');

      const mp4Header = Buffer.from([
        0x00, 0x00, 0x00, 0x18,
        0x66, 0x74, 0x79, 0x70, // ftyp
        0x69, 0x73, 0x6f, 0x6d, // isom
      ]);
      expect(detectMediaType(mp4Header)).toBe('video/mp4');

      expect(normalizeSocialUrl('https://www.threads.net/@alice/post/123', SocialPlatform.THREADS)).toBeTruthy();
    });

    it('validates CreateApplicationDto optional socialAccountId, non-negative CreateOfferDto, and strips spoofed Influencer stats', async () => {
      const appDto = plainToInstance(CreateApplicationDto, {
        applicationMessage: 'Interested in collaborating!',
      });
      expect(await validate(appDto)).toHaveLength(0);

      const negOffer = plainToInstance(CreateOfferDto, {
        compensationAmount: -100,
      });
      expect((await validate(negOffer)).length).toBeGreaterThan(0);

      const badProfileDto = plainToInstance(UpdateInfluencerProfileDto, {
        minPricePerReel: -50,
        totalFollowers: 9999999,
      });
      expect((await validate(badProfileDto)).length).toBeGreaterThan(0);

      const infRepo: any = {
        findByUserId: jest.fn().mockResolvedValue({ userId: 'u-1', handle: 'a' }),
        updateProfile: jest.fn(async (_u, d) => d),
      };
      const cache: any = { invalidate: jest.fn() };
      const infSvc = new InfluencerService(infRepo, cache);
      await infSvc.updateProfile('u-1', {
        bio: 'Real bio',
        totalFollowers: 9999999,
        totalReach: 9999999,
        avgEngagementRate: 99,
      } as any);
      expect(infRepo.updateProfile).toHaveBeenCalledWith('u-1', { bio: 'Real bio' });
    });
  });
});
