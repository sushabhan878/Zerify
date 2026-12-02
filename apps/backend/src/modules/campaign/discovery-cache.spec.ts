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
