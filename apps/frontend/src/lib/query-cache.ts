import { browserSessionScope } from './browser-session';
import { QueryClient } from "@tanstack/react-query";
import type { ReadGroup } from "./cache-policy";

const createClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 300_000,
        retry: false,
        refetchOnWindowFocus: true,
      },
    },
  });
let browserClient: QueryClient | undefined;
let fingerprint: string | undefined;
let session = "anonymous";
let controller = new AbortController();
let revision = 0;

export function getQueryClient() {
  if (typeof window === "undefined") return createClient();
  return (browserClient ??= createClient());
}

export function purgeLegacyCaches() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (
        /^zerify_.*(profile_cache|social_accounts_cache|beneficiary|saved_upi|billing_details)/.test(
          key,
        ) ||
        key === "zerify_saved_campaigns"
      )
        localStorage.removeItem(key);
    }
  } catch {
    /* Storage may be disabled. */
  }
}

/** Token and identity changes rotate a memory-only scope; tokens never become query keys. */
export function cacheSession() {
  if (typeof window === "undefined")
    return {
      scope: "server",
      signal: controller.signal,
      revision,
      authenticated: false,
    };
  let next = "";
  let token = "";
  let expired = false;
  try {
    if (process.env.NEXT_PUBLIC_API_URL?.startsWith('/')) {
      token = browserSessionScope();
    } else {
      token = localStorage.getItem("zerify_token") || localStorage.getItem("token") || "";
      try {
        const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
        expired = typeof payload.exp === "number" && payload.exp * 1000 <= Date.now();
      } catch {
        /* The API verifies malformed/opaque credentials. */
      }
    }
    let identity: { id?: string; role?: string } | null = null;
    try {
      identity = JSON.parse(localStorage.getItem("zerify_user") || "null");
    } catch {}
    next = JSON.stringify([
      token,
      identity?.id || "",
      identity?.role || "",
      expired,
    ]);
  } catch {}
  if (next !== fingerprint) {
    fingerprint = next;
    session = crypto.randomUUID();
    controller.abort();
    controller = new AbortController();
    revision++;
    browserClient?.clear();
    purgeLegacyCaches();
  }
  return {
    scope: session,
    signal: controller.signal,
    revision,
    authenticated: Boolean(token) && !expired,
  };
}

export function resetReadCache() {
  controller.abort();
  controller = new AbortController();
  revision++;
  browserClient?.clear();
}

export async function invalidateReadGroups(
  groups: ReadGroup[],
  broadcast = true,
) {
  if (!groups.length) return;
  if (groups.includes("profiles")) revision++;
  const client = getQueryClient();
  const predicate = (query: { queryKey: readonly unknown[] }) =>
    groups.includes(query.queryKey[2] as ReadGroup);
  // Cancel first so a pre-mutation response cannot overwrite fresh data.
  try {
    await client.cancelQueries({ predicate });
    await client.invalidateQueries({ predicate, refetchType: "active" });
  } catch {
    // A cache observer failure must not make a committed mutation appear to fail.
    client
      .getQueryCache()
      .findAll({ predicate })
      .forEach((query) => query.invalidate());
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("zerify_read_cache_update", { detail: groups }),
    );
    if (broadcast && typeof BroadcastChannel !== "undefined") {
      try {
        const channel = new BroadcastChannel("zerify-read-cache");
        channel.postMessage(groups);
        channel.close();
      } catch {
        /* Cache notification failure must not turn a committed write into an error. */
      }
    }
  }
}

export function accountStorageKey(key: string) {
  try {
    const user = JSON.parse(localStorage.getItem("zerify_user") || "null");
    return `${key}:${user?.id || "anonymous"}`;
  } catch {
    return `${key}:anonymous`;
  }
}
