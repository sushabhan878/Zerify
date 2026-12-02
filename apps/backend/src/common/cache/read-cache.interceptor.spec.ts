import { ConfigService } from "@nestjs/config";
import { lastValueFrom, of, throwError } from "rxjs";
import { ReadCacheInterceptor } from "./read-cache.interceptor";
import { ReadCacheService } from "./read-cache.service";
import { mutationGroups, responseCachePolicy } from "./cache-policy";

describe("ReadCacheInterceptor", () => {
  const makeCache = () =>
    new ReadCacheService(
      new ConfigService({
        CACHE_ENABLED: "true",
        UPSTASH_REDIS_REST_URL: "",
        UPSTASH_REDIS_REST_TOKEN: "",
      }),
    );
  function context(
    path: string,
    user?: { id: string; role: string },
    method = "GET",
  ) {
    const response = { statusCode: 200, setHeader: jest.fn(), vary: jest.fn() };
    return {
      response,
      execution: {
        getType: () => "http",
        switchToHttp: () => ({
          getRequest: () => ({ path, originalUrl: path, user, method }),
          getResponse: () => response,
        }),
      } as any,
    };
  }

  it("isolates private responses by authenticated user and role and sets no-store", async () => {
    const subject = new ReadCacheInterceptor(makeCache());
    const next = { handle: jest.fn(() => of({ safe: true })) };
    for (const user of [
      { id: "alice", role: "BRAND" },
      { id: "alice", role: "BRAND" },
      { id: "bob", role: "BRAND" },
      { id: "alice", role: "INFLUENCER" },
    ]) {
      const ctx = context("/api/v1/brand/analytics/overview", user);
      await lastValueFrom(subject.intercept(ctx.execution, next));
      expect(ctx.response.setHeader).toHaveBeenCalledWith(
        "Cache-Control",
        "private, no-store",
      );
    }
    expect(next.handle).toHaveBeenCalledTimes(3);
  });

  it("invalidates only after successful writes, and never caches failures", async () => {
    const cache = makeCache(),
      invalidate = jest.spyOn(cache, "invalidate");
    const subject = new ReadCacheInterceptor(cache);
    await expect(
      lastValueFrom(
        subject.intercept(
          context("/api/v1/campaigns/a", undefined, "PATCH").execution,
          { handle: () => throwError(() => new Error("rollback")) },
        ),
      ),
    ).rejects.toThrow("rollback");
    expect(invalidate).not.toHaveBeenCalled();
    await lastValueFrom(
      subject.intercept(
        context("/api/v1/campaigns/a", undefined, "PATCH").execution,
        { handle: () => of({ saved: true }) },
      ),
    );
    expect(invalidate).toHaveBeenCalledWith(
      expect.arrayContaining(["campaigns", "directory"]),
    );
  });

  it.each([
    "/wallet",
    "/payments/me",
    "/payout-accounts/me",
    "/campaigns/a/eligibility",
    "/deliverables/a/assets/b",
    "/social/youtube/login",
    "/auth/me",
    "/influencer/profile",
  ])("keeps sensitive/authoritative %s live", (path) => {
    expect(responseCachePolicy(path)).toBeUndefined();
  });

  it("invalidates all profile dependencies when a social account changes", () => {
    expect(mutationGroups("/social/accounts/a")).toEqual(
      expect.arrayContaining(["directory", "profiles", "campaigns"]),
    );
  });
});
