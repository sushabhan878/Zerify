import { ConfigService } from "@nestjs/config";
import { ReadCacheService } from "../../common/cache/read-cache.service";
import { CurrencyService } from "./currency.service";

describe("Currency snapshot cache", () => {
  it("warms a database snapshot into the fast cache without repeatedly querying PostgreSQL", async () => {
    const fetchedAt = new Date(Date.now() - 600_000);
    const rows = [
      "INR",
      "EUR",
      "GBP",
      "JPY",
      "CAD",
      "AUD",
      "CHF",
      "CNY",
      "SGD",
      "AED",
    ].map((quoteCurrency) => ({
      quoteCurrency,
      rate: 84,
      provider: "database",
      fetchedAt,
      rateTimestamp: fetchedAt,
    }));
    const prisma = { exchangeRate: { findMany: jest.fn(async () => rows) } };
    const provider = { isAvailable: jest.fn() };
    const cache = new ReadCacheService(
      new ConfigService({
        UPSTASH_REDIS_REST_URL: "",
        UPSTASH_REDIS_REST_TOKEN: "",
      }),
    );
    const service = new CurrencyService(
      prisma as any,
      provider as any,
      {} as any,
      cache,
    );
    await service.getRates("USD");
    expect((await service.getRates("USD")).rates.INR).toBe(84);
    expect(prisma.exchangeRate.findMany).toHaveBeenCalledTimes(1);
    expect(provider.isAvailable).not.toHaveBeenCalled();
  });
  it("combines cold requests for different bases into one external USD snapshot fetch", async () => {
    const prisma = {
      exchangeRate: {
        findMany: jest.fn(async () => []),
        upsert: jest.fn(async () => ({})),
      },
    };
    const provider = {
      isAvailable: jest.fn(async () => true),
      getRates: jest.fn(async () => {
        await new Promise((resolve) => setImmediate(resolve));
        return {
          rates: { USD: 1, INR: 84, EUR: 0.9 },
          provider: "test-provider",
          date: "2026-11-06T00:00:00.000Z",
        };
      }),
    };
    const fallback = { getRates: jest.fn() };
    const cache = new ReadCacheService(
      new ConfigService({
        UPSTASH_REDIS_REST_URL: "",
        UPSTASH_REDIS_REST_TOKEN: "",
      }),
    );
    const service = new CurrencyService(
      prisma as any,
      provider as any,
      fallback as any,
      cache,
    );
    const [usd, inr, eur] = await Promise.all([
      service.getRates("USD"),
      service.getRates("INR"),
      service.getRates("EUR"),
    ]);
    expect(provider.getRates).toHaveBeenCalledTimes(1);
    expect(fallback.getRates).not.toHaveBeenCalled();
    expect(usd.rates.INR).toBe(84);
    expect(inr.rates.INR).toBe(1);
    expect(eur.rates.EUR).toBe(1);
    expect(inr.isCached).toBe(true);
  });
});
