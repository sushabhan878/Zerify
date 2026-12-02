import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Redis } from "@upstash/redis";
import { createHash, randomUUID } from "crypto";
import { sanitizeResponse } from "../interceptors/sensitive-fields.interceptor";
import { CacheGroup, groupsForKey } from "./cache-policy";
import { jsonInteger } from "../json-integer";

interface Entry<T> {
  value: T;
  expiresAt: number;
}

function copyJson<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value, (_key, item) =>
      typeof item === "bigint" ? jsonInteger(item) : item,
    ),
  );
}

/** Disposable read cache. No process-local shadow cache when Redis is configured. */
@Injectable()
export class ReadCacheService {
  private readonly logger = new Logger(ReadCacheService.name);
  private readonly redis?: Redis;
  private readonly enabled: boolean;
  private readonly prefix: string;
  private readonly maxEntries: number;
  private readonly memory = new Map<string, Entry<unknown>>();
  private readonly versions = new Map<CacheGroup, string>();
  private readonly dirty = new Map<CacheGroup, string>();
  private readonly flights = new Map<string, Promise<unknown>>();
  private unavailableUntil = 0;
  private readonly counters = {
    hits: 0,
    misses: 0,
    errors: 0,
    writes: 0,
    invalidations: 0,
    coalesced: 0,
  };

  constructor(config: ConfigService) {
    this.enabled = config.get<string>("CACHE_ENABLED") !== "false";
    this.prefix =
      config.get<string>("CACHE_NAMESPACE") ||
      `zerify:${config.get("NODE_ENV") || "development"}:reads:v1`;
    const configuredLimit = Number(config.get("CACHE_MAX_ENTRIES"));
    this.maxEntries =
      Number.isFinite(configuredLimit) && configuredLimit > 0
        ? Math.min(5000, Math.max(10, configuredLimit))
        : 500;
    const url = config.get<string>("UPSTASH_REDIS_REST_URL");
    const token = config.get<string>("UPSTASH_REDIS_REST_TOKEN");
    if (this.enabled && url && token) {
      const timeout = Math.min(
        2_000,
        Math.max(250, Number(config.get("CACHE_TIMEOUT_MS")) || 700),
      );
      try {
        this.redis = new Redis({
          url,
          token,
          retry: { retries: 0 },
          signal: () => AbortSignal.timeout(timeout),
        });
        this.logger.log("Shared read cache configured (Upstash REST)");
      } catch {
        this.enabled = false;
        this.logger.warn("Invalid REST cache settings; read caching bypassed");
      }
    } else if (this.enabled) {
      this.logger.log(
        "Bounded in-memory read cache configured; Upstash REST credentials are absent",
      );
    }
  }

  getStats() {
    return {
      ...this.counters,
      store: !this.enabled ? "disabled" : this.redis ? "upstash" : "memory",
      entries: this.memory.size,
      inFlight: this.flights.size,
    };
  }

  private failed() {
    this.counters.errors++;
    if (Date.now() >= this.unavailableUntil)
      this.logger.warn(
        "Read cache unavailable; serving source data and retrying after 10 seconds",
      );
    this.unavailableUntil = Date.now() + 10_000;
  }

  private async physicalKey(key: string): Promise<string | undefined> {
    if (
      !this.enabled ||
      /^(influencer|brand):profile:/.test(key) ||
      Date.now() < this.unavailableUntil
    )
      return undefined;
    const groups = groupsForKey(key);
    try {
      if (this.redis) {
        // Replay missed invalidations before allowing reads after an outage.
        if (this.dirty.size) {
          await this.flushInvalidations([...this.dirty]);
        }
        const versionKeys = groups.map(
          (group) => `${this.prefix}:version:${group}`,
        );
        let versions = await this.redis.mget<string[]>(...versionKeys);
        if (versions.some((version) => !version)) {
          // A missing/evicted metadata key must never resurrect an old "initial" snapshot.
          await Promise.all(
            versionKeys.map((versionKey, index) =>
              versions[index]
                ? Promise.resolve()
                : this.redis.set(versionKey, randomUUID(), { nx: true }),
            ),
          );
          versions = await this.redis.mget<string[]>(...versionKeys);
        }
        if (versions.some((version) => !version))
          throw new Error("Cache versions unavailable");
        return this.dataKey(key, versions);
      }
      return this.dataKey(
        key,
        groups.map((group) => this.versions.get(group) || "initial"),
      );
    } catch {
      this.failed();
      return undefined;
    }
  }

  private dataKey(key: string, versions: string[]) {
    return `${this.prefix}:data:${createHash("sha256")
      .update(JSON.stringify([key, versions]))
      .digest("hex")}`;
  }

  private async read<T>(key: string): Promise<T | undefined> {
    try {
      const entry = this.redis
        ? await this.redis.get<Entry<T>>(key)
        : (this.memory.get(key) as Entry<T>);
      if (entry && entry.expiresAt > Date.now()) {
        this.counters.hits++;
        // Return an independent JSON value, just as the shared store does.
        return copyJson(entry.value);
      }
      this.memory.delete(key);
    } catch {
      this.failed();
    }
    this.counters.misses++;
    return undefined;
  }

  private async write<T>(key: string, value: T, ttl: number) {
    if (
      value === undefined ||
      value === null ||
      ttl <= 0 ||
      Date.now() < this.unavailableUntil
    )
      return;
    try {
      const safe = copyJson(sanitizeResponse(value));
      const entry = { value: safe, expiresAt: Date.now() + ttl };
      // Avoid expensive, unbounded directory payloads in Redis and local memory.
      if (Buffer.byteLength(JSON.stringify(entry)) > 1_000_000) return;
      if (this.redis) await this.redis.set(key, entry, { px: ttl });
      else {
        for (const [cachedKey, item] of this.memory)
          if (item.expiresAt <= Date.now()) this.memory.delete(cachedKey);
        this.memory.delete(key);
        if (this.memory.size >= this.maxEntries)
          this.memory.delete(this.memory.keys().next().value);
        this.memory.set(key, entry);
      }
      this.counters.writes++;
    } catch {
      this.failed();
    }
  }

  async get<T>(key: string): Promise<T | undefined> {
    const physical = await this.physicalKey(key);
    return physical ? this.read<T>(physical) : undefined;
  }

  async set<T>(key: string, value: T, ttl = 60_000): Promise<T> {
    const physical = await this.physicalKey(key);
    if (physical) await this.write(physical, value, ttl);
    return value;
  }

  async wrap<T>(key: string, load: () => Promise<T>, ttl = 60_000): Promise<T> {
    const physical = await this.physicalKey(key);
    if (!physical) return load();
    const cached = await this.read<T>(physical);
    if (cached !== undefined) return cached;
    const running = this.flights.get(physical);
    if (running) {
      this.counters.coalesced++;
      return copyJson(sanitizeResponse(await running)) as T;
    }
    if (this.flights.size >= this.maxEntries) return load();
    const task = (async () => {
      const result = await load();
      // Captured BEFORE loading: an overlapping write cannot repopulate the new generation.
      await this.write(
        physical,
        result,
        Math.max(1, Math.floor(ttl * (0.9 + Math.random() * 0.1))),
      );
      return result;
    })();
    this.flights.set(physical, task);
    try {
      return copyJson(sanitizeResponse(await task)) as T;
    } finally {
      this.flights.delete(physical);
    }
  }

  async invalidate(groups: CacheGroup[]) {
    if (!this.enabled || !groups.length) return;
    this.counters.invalidations++;
    groups.forEach((group) => {
      const version = randomUUID();
      this.versions.set(group, version);
      this.dirty.set(group, version);
    });
    if (!this.redis) {
      this.dirty.clear();
      return;
    }
    if (Date.now() < this.unavailableUntil) return;
    try {
      await this.flushInvalidations(
        groups.map((group) => [group, this.dirty.get(group)]),
      );
    } catch {
      this.failed();
    }
  }

  private async flushInvalidations(pending: [CacheGroup, string][]) {
    await this.redis.mset(
      Object.fromEntries(
        pending.map(([group, version]) => [
          `${this.prefix}:version:${group}`,
          version,
        ]),
      ),
    );
    // An earlier successful write must not acknowledge a newer failed invalidation.
    for (const [group, version] of pending)
      if (this.dirty.get(group) === version) this.dirty.delete(group);
  }

  async del(key: string) {
    await this.invalidate(groupsForKey(key));
    return true;
  }
}
