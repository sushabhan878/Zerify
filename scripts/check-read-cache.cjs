// A disposable cache probe. Never prints credentials or touches application cache namespaces.
const path = require("node:path");
const { randomUUID } = require("node:crypto");
require("dotenv").config({
  path: path.resolve(__dirname, "../apps/backend/.env"),
  quiet: true,
});
require("ts-node").register({
  project: path.resolve(__dirname, "../apps/backend/tsconfig.json"),
  transpileOnly: true,
});
const { Redis } = require("@upstash/redis");
const { ConfigService } = require("@nestjs/config");
const {
  ReadCacheService,
} = require("../apps/backend/src/common/cache/read-cache.service");

async function check() {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token)
    throw Object.assign(new Error(), { code: "MISSING_UPSTASH_REST_SETTINGS" });
  const redis = new Redis({
    url,
    token,
    retry: { retries: 0 },
    signal: () => AbortSignal.timeout(2000),
  });
  await redis.ping();
  const namespace = `zerify:cache-check:${randomUUID()}`;
  const permissionKey = `${namespace}:write-permission`;
  // A read-only token can PING/GET but cannot populate the application cache.
  await redis.set(permissionKey, "probe", { px: 15_000 });
  const cache = new ReadCacheService(
    new ConfigService({
      CACHE_NAMESPACE: namespace,
      CACHE_ENABLED: "true",
      CACHE_TIMEOUT_MS: 2000,
    }),
  );
  const keys = [permissionKey, `${namespace}:version:reference`];
  let loads = 0;
  let primaryError;
  const load = async () => ({ sourceRead: ++loads });
  try {
    // Inspect only this diagnostic's physical keys for precise cleanup.
    keys.push(await cache.physicalKey("reference:probe"));
    await cache.wrap("reference:probe", load, 15_000);
    const cached = await cache.wrap("reference:probe", load, 15_000);
    if (cached.sourceRead !== 1 || loads !== 1)
      throw Object.assign(new Error(), { code: "CACHE_HIT_FAILED" });
    await cache.invalidate(["reference"]);
    keys.push(await cache.physicalKey("reference:probe"));
    const fresh = await cache.wrap("reference:probe", load, 15_000);
    if (fresh.sourceRead !== 2 || cache.getStats().errors)
      throw Object.assign(new Error(), { code: "INVALIDATION_FAILED" });
    console.log(
      JSON.stringify(
        {
          connection: "ok",
          cacheHit: "ok",
          invalidation: "ok",
          stats: cache.getStats(),
        },
        null,
        2,
      ),
    );
  } catch (error) {
    primaryError = error;
    throw error;
  } finally {
    try {
      await redis.del(...keys.filter(Boolean));
    } catch (error) {
      if (!primaryError) throw error;
    }
  }
}

check().catch((error) => {
  if (/\bNOPERM\b/.test(String(error.message || ""))) {
    console.error(
      "Read cache check failed: the saved Upstash REST token lacks write permissions. Set UPSTASH_REDIS_REST_TOKEN in apps/backend/.env to this database's standard read/write REST token. Keep the token in .env; credentials were not printed.",
    );
    process.exitCode = 1;
    return;
  }
  const code =
    error.cause?.code || error.code || error.name || "CACHE_CHECK_FAILED";
  console.error(
    `Read cache check failed (${code}). Verify the backend Upstash REST settings and network access. Credentials were not printed.`,
  );
  process.exitCode = 1;
});
