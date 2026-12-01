export type ReadGroup =
  "directory" | "campaigns" | "profiles" | "reviews" | "reference";
export interface ReadPolicy {
  ttl: number;
  group: ReadGroup;
  public?: boolean;
}

/** Opt-in list: unrecognized routes, credentials, money and eligibility never get cached. */
export function readPolicy(path: string): ReadPolicy | undefined {
  if (path === "/reviews/questions")
    return { ttl: 3_600_000, group: "reviews", public: true };
  if (path === "/currencies")
    return { ttl: 3_600_000, group: "reference", public: true };
  if (path === "/currencies/rates")
    return { ttl: 300_000, group: "reference", public: true };
  if (/^\/(brand|influencer)\/discovery$/.test(path))
    return { ttl: 30_000, group: "directory", public: true };
  if (/^\/(brand|influencer)\/profile\/summary$/.test(path))
    return { ttl: 60_000, group: "profiles" };
  if (path === "/brand/analytics/overview" || path === "/influencer/analytics")
    return { ttl: 30_000, group: "campaigns" };
  if (
    /^\/social\/(accounts(?:\/[^/]+\/analytics)?|user\/demographics)$/.test(
      path,
    )
  )
    return { ttl: 30_000, group: "profiles" };
  if (/^\/reviews\/(influencer|brand)\/[^/]+\/rating$/.test(path))
    return { ttl: 60_000, group: "reviews", public: true };
  if (/^\/reviews\/campaign\/[^/]+(?:\/status)?$/.test(path))
    return { ttl: 15_000, group: "reviews" };
  if (path === "/campaigns/discover")
    return { ttl: 30_000, group: "campaigns", public: true };
  if (
    /^\/campaigns(?:\/[^/]+)?$/.test(path) ||
    /^\/campaigns\/[^/]+\/(applications|offers|participants)$/.test(path)
  )
    return { ttl: 15_000, group: "campaigns" };
  if (
    /^\/influencer\/(my-applications|my-offers|my-collaborations|my-network)$/.test(
      path,
    )
  )
    return { ttl: 15_000, group: "campaigns" };
  if (
    /^\/(applications|offers|participants)\/[^/]+$/.test(path) ||
    /^\/(brand\/(applications|deals)|campaigns\/deals)$/.test(path)
  )
    return { ttl: 15_000, group: "campaigns" };
  if (/^\/brand\/saved-creators(?:\/detailed)?$/.test(path))
    return { ttl: 30_000, group: "directory" };
  if (/^\/creators\/[^/]+\/invited-campaign-ids$/.test(path))
    return { ttl: 15_000, group: "campaigns" };
  if (
    /^\/participants\/[^/]+\/deliverables$/.test(path) ||
    /^\/deliverables\/[^/]+$/.test(path)
  )
    return { ttl: 15_000, group: "campaigns" };
  if (path === "/me/preferences/currency")
    return { ttl: 60_000, group: "profiles" };
  return undefined;
}

export function changedGroups(path: string): ReadGroup[] {
  if (/^\/payout-accounts(\/|$)/.test(path)) return ["profiles", "campaigns"];
  if (
    /^\/(auth|social)\//.test(path) ||
    /^\/(brand|influencer|me|users)(\/|$)/.test(path)
  )
    return ["profiles", "directory", "campaigns"];
  if (/^\/reviews(\/|$)/.test(path)) return ["reviews", "directory"];
  if (
    /^\/(campaigns|applications|offers|participants|deliverables|payments|wallet|wallets|payouts|disputes|webhooks|admin)(\/|$)/.test(
      path,
    )
  )
    return ["campaigns", "reviews", "directory"];
  return [];
}
