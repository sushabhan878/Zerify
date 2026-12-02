import { ConfigService } from "@nestjs/config";
import { ReadCacheService } from "./read-cache.service";
import { profileSummary } from "./profile-summary";
import { Prisma } from "@prisma/client";

const mockData = new Map<string, any>();
const mockRedis = {
  get: jest.fn(async (key: string) => mockData.get(key) ?? null),
  set: jest.fn(async (key: string, value: any, options?: { nx?: boolean }) => {
    if (options?.nx && mockData.has(key)) return null;
    mockData.set(key, value);
    return "OK";
  }),
  mget: jest.fn(async (...keys: string[]) =>
    keys.map((key) => mockData.get(key) ?? null),
  ),
  mset: jest.fn(async (values: Record<string, unknown>) => {
    Object.entries(values).forEach(([key, value]) => mockData.set(key, value));
    return "OK";
  }),
};
jest.mock("@upstash/redis", () => ({
  Redis: jest.fn().mockImplementation(() => mockRedis),
}));

function cache(remote = false, extra = {}) {
  return new ReadCacheService(
    new ConfigService({
      NODE_ENV: "test",
      CACHE_NAMESPACE: "test-cache",
      CACHE_MAX_ENTRIES: 10,
      UPSTASH_REDIS_REST_URL: remote ? "https://example.upstash.io" : "",
      UPSTASH_REDIS_REST_TOKEN: remote ? "test-token" : "",
      ...extra,
    }),
  );
}

describe("ReadCacheService", () => {
  beforeEach(() => {
    mockData.clear();
    jest.clearAllMocks();
  });
  afterEach(() => jest.restoreAllMocks());

  it.each([false, true])(
    "reuses cached reads and isolates caller data (remote=%s)",
    async (remote) => {
      const subject = cache(remote);
      const load = jest.fn(async () => ({ nested: { count: 1 } }));
      await subject.wrap("summary:alice", load, 1000);
      const second = await subject.wrap("summary:alice", load, 1000);
      second.nested.count = 9;
      expect(
        (await subject.wrap("summary:alice", load, 1000)).nested.count,
      ).toBe(1);
      await subject.wrap("summary:bob", load, 1000);
      expect(load).toHaveBeenCalledTimes(2);
    },
  );

  it("coalesces concurrent misses and never caches rejected loads", async () => {
    const subject = cache();
    let finish: (value: any) => void;
    const load = jest.fn(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const first = subject.wrap("summary:alice", load);
    const second = subject.wrap("summary:alice", load);
    await new Promise((resolve) => setImmediate(resolve));
    finish!({ id: "alice" });
    await Promise.all([first, second]);
    expect(load).toHaveBeenCalledTimes(1);
    const fail = jest.fn(async () => {
      throw new Error("source failed");
    });
    await expect(subject.wrap("summary:failed", fail)).rejects.toThrow(
      "source failed",
    );
    await expect(subject.wrap("summary:failed", fail)).rejects.toThrow(
      "source failed",
    );
    expect(fail).toHaveBeenCalledTimes(2);
  });

  it.each([false, true])(
    "prevents an overlapping old read from refilling the new generation (remote=%s)",
    async (remote) => {
      const subject = cache(remote);
      let finish: (value: string) => void;
      const old = subject.wrap(
        "influencer:discovery:all",
        () =>
          new Promise<string>((resolve) => {
            finish = resolve;
          }),
      );
      await new Promise((resolve) => setImmediate(resolve));
      await subject.invalidate(["directory"]);
      await subject.wrap("influencer:discovery:all", async () => "new");
      finish!("old");
      await old;
      expect(
        await subject.wrap("influencer:discovery:all", async () => "wrong"),
      ).toBe("new");
    },
  );

  it("shares invalidation across separate server instances", async () => {
    const first = cache(true),
      second = cache(true);
    await first.wrap("overview:alice", async () => "old");
    expect(await second.wrap("overview:alice", async () => "wrong")).toBe(
      "old",
    );
    await second.invalidate(["campaigns"]);
    expect(await first.wrap("overview:alice", async () => "new")).toBe("new");
  });

  it("expires data, bounds memory, and keeps independent cache groups intact", async () => {
    const subject = cache();
    const now = jest.spyOn(Date, "now").mockReturnValue(10_000);
    await subject.wrap(
      "reference:currencies",
      async () => "currencies",
      60_000,
    );
    await subject.wrap("summary:alice", async () => "old", 1000);
    now.mockReturnValue(11_001);
    expect(await subject.wrap("summary:alice", async () => "new", 1000)).toBe(
      "new",
    );
    await subject.invalidate(["profiles"]);
    expect(
      await subject.wrap("reference:currencies", async () => "wrong"),
    ).toBe("currencies");
    for (let index = 0; index < 20; index++)
      await subject.wrap(`summary:${index}`, async () => index);
    expect(subject.getStats().entries).toBeLessThanOrEqual(10);
  });

  it("falls back to source on Redis failure and replays missed invalidations after recovery", async () => {
    const subject = cache(true);
    const now = jest.spyOn(Date, "now").mockReturnValue(10_000);
    await subject.wrap("overview:alice", async () => "old");
    mockRedis.mset.mockRejectedValueOnce(new Error("redis offline"));
    await subject.invalidate(["campaigns"]);
    expect(await subject.wrap("overview:alice", async () => "source")).toBe(
      "source",
    );
    now.mockReturnValue(21_000);
    expect(await subject.wrap("overview:alice", async () => "fresh")).toBe(
      "fresh",
    );
    expect(subject.getStats().errors).toBe(1);
  });

  it("rejects full-profile caching and strips nested credentials before shared storage", async () => {
    const subject = cache(true);
    await subject.set("influencer:profile:alice", {
      paymentDetails: { accountNumber: "private" },
    });
    expect(await subject.get("influencer:profile:alice")).toBeUndefined();
    await subject.wrap("influencer:discovery:all", async () => ({
      user: {
        password: "secret",
        socialAccounts: [
          { platform: "YOUTUBE", platformUserId: "yt", accessToken: "secret" },
        ],
      },
    }));
    expect(JSON.stringify([...mockData.values()])).not.toContain("secret");
    expect(
      profileSummary({
        id: "alice",
        currency: "INR",
        paymentDetails: "private",
        user: { password: "secret" },
      }),
    ).toEqual({ id: "alice", currency: "INR" });
  });

  it("can be disabled without blocking source requests", async () => {
    const subject = cache(false, { CACHE_ENABLED: "false" });
    const load = jest.fn(async () => "source");
    await subject.wrap("summary:alice", load);
    await subject.wrap("summary:alice", load);
    expect(load).toHaveBeenCalledTimes(2);
    expect(subject.getStats().entries).toBe(0);
  });

  it("preserves Decimal values consistently on cold reads and cache hits", async () => {
    const subject = cache();
    const load = async () => ({ amount: new Prisma.Decimal("19.95") });
    expect(await subject.wrap("overview:decimal", load)).toEqual({
      amount: "19.95",
    });
    expect(await subject.wrap("overview:decimal", load)).toEqual({
      amount: "19.95",
    });
  });

  it("does not resurrect initial cached data when a shared version key is evicted", async () => {
    const subject = cache(true);
    await subject.wrap("overview:alice", async () => "initial snapshot");
    await subject.invalidate(["campaigns"]);
    await subject.wrap("overview:alice", async () => "after update");
    mockData.delete("test-cache:version:campaigns");
    expect(
      await subject.wrap("overview:alice", async () => "current source"),
    ).toBe("current source");
  });

  it("keeps a newer failed invalidation pending when an older invalidation finishes late", async () => {
    const subject = cache(true),
      reader = cache(true);
    const now = jest.spyOn(Date, "now").mockReturnValue(10_000);
    let finish;
    mockRedis.mset.mockImplementationOnce(async (values) => {
      Object.entries(values).forEach(([key, value]) =>
        mockData.set(key, value),
      );
      await new Promise((resolve) => {
        finish = resolve;
      });
      return "OK";
    });
    const first = subject.invalidate(["campaigns"]);
    await new Promise((resolve) => setImmediate(resolve));
    await reader.wrap("overview:alice", async () => "after first write");
    mockRedis.mset.mockRejectedValueOnce(new Error("redis offline"));
    await subject.invalidate(["campaigns"]);
    finish();
    await first;
    now.mockReturnValue(21_000);
    expect(
      await subject.wrap("overview:alice", async () => "after second write"),
    ).toBe("after second write");
  });

  it("gives coalesced callers independent objects", async () => {
    const subject = cache();
    const load = async () => {
      await new Promise((resolve) => setImmediate(resolve));
      return { nested: { count: 1 } };
    };
    const [first, second] = await Promise.all([
      subject.wrap("summary:shared", load),
      subject.wrap("summary:shared", load),
    ]);
    first.nested.count = 99;
    expect(second.nested.count).toBe(1);
  });

  it("preserves large positive and negative bigint values across cache fills and hits", async () => {
    const subject = cache();
    const large = BigInt("9223372036854775807");
    const load = async () => ({
      credit: large,
      refund: -large,
      small: BigInt(-500),
    });
    const expected = {
      credit: large.toString(),
      refund: (-large).toString(),
      small: -500,
    };
    expect(await subject.wrap("overview:bigint", load)).toEqual(expected);
    expect(await subject.wrap("overview:bigint", load)).toEqual(expected);
  });
});
