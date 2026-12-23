import { ConfigService } from "@nestjs/config";
import { ReadCacheService } from "../../common/cache/read-cache.service";
import { DiscoveryService } from "./discovery.service";

describe("Campaign discovery cache boundaries", () => {
  it("shares the base query while calculating each creator’s match against live account data", async () => {
    const repository = {
      discoverCampaigns: jest.fn(async () => ({
        campaigns: [{ id: "campaign", requirement: { minFollowers: 1000 } }],
        total: 1,
      })),
    };
    const prisma = {
      influencerProfile: {
        findUnique: jest.fn(async () => ({ id: "profile" })),
      },
      socialAccount: {
        findMany: jest.fn(async ({ where }) => [
          { followerCount: where.userId === "alice" ? 5000 : 50 },
        ]),
      },
    };
    const cache = new ReadCacheService(
      new ConfigService({
        UPSTASH_REDIS_REST_URL: "",
        UPSTASH_REDIS_REST_TOKEN: "",
      }),
    );
    const service = new DiscoveryService(
      repository as any,
      prisma as any,
      cache,
    );
    const alice = await service.discoverCampaigns({}, "alice");
    const bob = await service.discoverCampaigns({}, "bob");
    expect(repository.discoverCampaigns).toHaveBeenCalledTimes(1);
    expect(alice.campaigns[0].eligibility).toBe("ELIGIBLE");
    expect(bob.campaigns[0].eligibility).toBe("NOT_ELIGIBLE");
    expect(prisma.socialAccount.findMany).toHaveBeenCalledTimes(2);
    await cache.invalidate(["campaigns"]);
    await service.discoverCampaigns({}, "alice");
    expect(repository.discoverCampaigns).toHaveBeenCalledTimes(2);
  });
});

it('ranks matching campaigns across database batches before returning the requested page', async () => {
  const campaigns = Array.from({ length: 54 }, (_, index) => ({
    id: String(index),
    status: 'OPEN',
    requirement: { minFollowers: index < 50 ? 10_000 : 1000 },
    applicationsClosedAt: index === 51 ? new Date() : null,
  }));
  const repository = {
    discoverCampaigns: jest.fn(async ({ skip, take }) => ({
      campaigns: campaigns.slice(skip, skip + take), total: campaigns.length,
    })),
  };
  const prisma = {
    influencerProfile: { findUnique: jest.fn().mockResolvedValue({ id: 'creator' }) },
    socialAccount: { findMany: jest.fn().mockResolvedValue([{ followerCount: 5000 }]) },
  };
  const service = new DiscoveryService(repository as any, prisma as any);
  const result = await service.discoverCampaigns({
    page: 1, limit: 2, minMatchScore: 70, sort: 'BEST_MATCH',
  } as any, 'creator-user');

  expect(repository.discoverCampaigns.mock.calls.map(([query]) => query.skip)).toEqual([0, 50]);
  expect(result.pagination).toEqual({ page: 1, limit: 2, total: 4, totalPages: 2 });
  expect(result.campaigns.map((campaign) => campaign.id)).toEqual(['50', '51']);
  expect(result.campaigns[0].applicationAvailability).toEqual({ isOpen: true });
  expect(result.campaigns[1].applicationAvailability).toMatchObject({ isOpen: false, reason: expect.any(String) });
});
