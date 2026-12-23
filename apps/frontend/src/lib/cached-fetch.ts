import { changedGroups, readPolicy } from "./cache-policy";
import {
  cacheSession,
  getQueryClient,
  invalidateReadGroups,
} from "./query-cache";

interface CachedResponse {
  body: string;
  status: number;
  statusText: string;
  headers: [string, string][];
}

function combinedSignal(signals: (AbortSignal | null | undefined)[]) {
  const active = signals.filter((signal): signal is AbortSignal => Boolean(signal));
  if (typeof AbortSignal !== "undefined" && typeof (AbortSignal as any).any === "function") {
    return (AbortSignal as any).any(active);
  }
  const controller = new AbortController();
  for (const signal of active) {
    if (signal.aborted) {
      controller.abort(signal.reason);
      break;
    }
    signal.addEventListener("abort", () => controller.abort(signal.reason), { once: true });
  }
  return controller.signal;
}

function responseFrom(data: CachedResponse) {
  return new Response(data.body, {
    status: data.status,
    statusText: data.statusText,
    headers: data.headers,
  });
}

/** Fetch-compatible migration path for existing components, backed by one TanStack client. */
export async function cachedFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
): Promise<Response> {
  if (typeof window === "undefined") return globalThis.fetch(input, init);
  const url = new URL(
    input instanceof Request ? input.url : String(input),
    window.location.origin,
  );
  const api = new URL(
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api/v1",
    window.location.origin,
  );
  const apiPath = api.pathname.replace(/\/$/, "");
  if (url.origin !== api.origin || !url.pathname.startsWith(`${apiPath}/`))
    return globalThis.fetch(input, init);
  const path = url.pathname.slice(apiPath.length).replace(/\/$/, "");
  const method = (
    init.method || (input instanceof Request ? input.method : "GET")
  ).toUpperCase();
  const proxied = apiPath === '/api/backend' && url.origin === window.location.origin;
  if (proxied && path.startsWith('/auth/') && method !== 'GET') {
    return globalThis.fetch(input, init);
  }
  const callerSignal =
    init.signal !== undefined
      ? init.signal
      : input instanceof Request
        ? input.signal
        : undefined;
  callerSignal?.throwIfAborted();
  const session = cacheSession();
  const headers = new Headers(
    init.headers || (input instanceof Request ? input.headers : undefined),
  );
  const policy =
    method === "GET" && !init.body && !(input instanceof Request)
      ? readPolicy(path)
      : undefined;
  const expectedAuth = (() => {
    if (proxied) return "";
    try {
      const token =
        localStorage.getItem("zerify_token") || localStorage.getItem("token");
      return token ? `Bearer ${token}` : "";
    } catch {
      return "";
    }
  })();
  const cookieAuthenticated = proxied && session.authenticated &&
    (init.credentials ?? (input instanceof Request ? input.credentials : 'same-origin')) !== 'omit' &&
    !headers.has('Authorization');
  // A caller with an explicit different credential must never share this session's results.
  const canCache =
    policy &&
    !callerSignal &&
    init.cache !== "no-store" &&
    (policy.public || cookieAuthenticated ||
      Boolean(
        session.authenticated &&
        expectedAuth &&
        headers.get("Authorization") === expectedAuth,
      )) &&
    (!headers.get("Authorization") ||
      headers.get("Authorization") === expectedAuth) &&
    !headers.has("Range") &&
    !headers.has("If-None-Match") &&
    !headers.has("If-Modified-Since");
  const liveFetch = async (signal?: AbortSignal) => {
    const response = await globalThis.fetch(input, {
      ...init,
      cache: "no-store",
      signal: combinedSignal([session.signal, callerSignal, signal]),
    });
    const current = cacheSession();
    if (current.scope !== session.scope || session.signal.aborted)
      throw new DOMException("Account changed", "AbortError");
    if (
      method === "GET" &&
      /^\/(brand|influencer)\/profile$/.test(path) &&
      current.revision !== session.revision
    )
      throw new DOMException("Profile changed during read", "AbortError");
    return response;
  };
  const reportSessionExpiry = (response: Response) => {
    if (
      response.status === 401 &&
      (cookieAuthenticated || (expectedAuth && headers.get("Authorization") === expectedAuth))
    )
      window.dispatchEvent(new Event("zerify_session_expired"));
    return response;
  };
  if (!canCache) {
    let response = await liveFetch();
    if (
      method === "GET" &&
      /^\/(brand|influencer)\/profile$/.test(path) &&
      response.ok
    ) {
      const body = await response.text();
      const current = cacheSession();
      if (
        session.signal.aborted ||
        current.scope !== session.scope ||
        current.revision !== session.revision
      )
        throw new DOMException("Profile changed during read", "AbortError");
      response = new Response(body, {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers,
      });
    }
    if (!["GET", "HEAD", "OPTIONS"].includes(method) && response.ok)
      await invalidateReadGroups(changedGroups(path));
    return reportSessionExpiry(response);
  }
  url.searchParams.sort();
  const key = [
    "api",
    session.scope,
    policy.group,
    `${url.pathname}${url.search}`,
    (cookieAuthenticated || headers.has("Authorization")) ? "authenticated" : "anonymous",
    init.credentials || "same-origin",
    headers.get("Accept") || "",
    headers.get("Accept-Language") || "",
  ];
  const client = getQueryClient();
  if (
    init.cache === "no-store" ||
    init.cache === "reload" ||
    init.cache === "no-cache"
  )
    client.removeQueries({ queryKey: key, exact: true });
  try {
    const data = await client.fetchQuery<CachedResponse>({
      queryKey: key,
      staleTime: policy.ttl,
      gcTime: Math.max(policy.ttl, 300_000),
      queryFn: async ({ signal }) => {
        const response = await liveFetch(signal);
        if (
          response.status !== 200 ||
          !response.headers.get("Content-Type")?.includes("application/json")
        )
          throw response;
        const body = await response.text();
        // A concurrent mutation can cancel the request while its body is being read.
        if (
          signal.aborted ||
          session.signal.aborted ||
          cacheSession().scope !== session.scope
        )
          throw new DOMException("Read invalidated", "AbortError");
        return {
          body,
          status: response.status,
          statusText: response.statusText,
          headers: Array.from(response.headers.entries()),
        };
      },
    });
    if (data.body.length > 1_000_000)
      client.removeQueries({ queryKey: key, exact: true });
    // Bound browser memory even when a user visits many filter combinations.
    const inactive = client
      .getQueryCache()
      .getAll()
      .filter(
        (query) =>
          query.getObserversCount() === 0 && query.state.fetchStatus === "idle",
      );
    if (inactive.length > 150)
      inactive
        .sort((a, b) => a.state.dataUpdatedAt - b.state.dataUpdatedAt)
        .slice(0, inactive.length - 150)
        .forEach((query) => client.getQueryCache().remove(query));
    if (cacheSession().scope !== session.scope || session.signal.aborted)
      throw new DOMException("Account changed", "AbortError");
    return responseFrom(data);
  } catch (error) {
    // Keep native fetch semantics: HTTP failures are Responses, network failures reject.
    if (error instanceof Response) return reportSessionExpiry(error.clone());
    throw error;
  }
}
