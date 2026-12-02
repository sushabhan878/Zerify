/** Cache only read models. Money, authorization and workflow decisions stay live. */
export type CacheGroup =
  "directory" | "campaigns" | "profiles" | "reviews" | "reference";

export function groupsForKey(key: string): CacheGroup[] {
  if (key.startsWith("fx_") || key.startsWith("reference:"))
    return ["reference"];
  if (key.startsWith("review:")) return ["reviews"];
  if (key.includes("discovery")) return ["directory", "campaigns"];
  if (key.includes("analytics") || key.startsWith("overview:"))
    return ["campaigns", "profiles"];
  return ["profiles"];
}

export function mutationGroups(path: string): CacheGroup[] {
  if (/^\/payout-accounts(\/|$)/.test(path)) return ["profiles", "campaigns"];
  if (
    /^\/(auth|social)\//.test(path) ||
    /^\/(brand|influencer|me|users)(\/|$)/.test(path)
  ) {
    return ["profiles", "directory", "campaigns"];
  }
  if (/^\/reviews(\/|$)/.test(path)) return ["reviews", "directory"];
  if (
    /^\/(campaigns|applications|offers|participants|deliverables|payments|wallet|wallets|payouts|disputes|webhooks|admin)(\/|$)/.test(
      path,
    )
  ) {
    return ["campaigns", "reviews", "directory"];
  }
  return [];
}

export function responseCachePolicy(
  path: string,
): { ttl: number; private: boolean } | undefined {
  if (path === "/currencies" || path === "/reviews/questions")
    return { ttl: 3_600_000, private: false };
  if (/^\/reviews\/(influencer|brand)\/[^/]+\/rating$/.test(path))
    return { ttl: 60_000, private: false };
  if (/^\/(brand|influencer)\/profile\/summary$/.test(path))
    return { ttl: 60_000, private: true };
  if (path === "/brand/analytics/overview")
    return { ttl: 30_000, private: true };
  return undefined;
}
