"use client";

import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/services/api";
import { readPolicy } from "@/lib/cache-policy";
import { cacheSession } from "@/lib/query-cache";

/** Observed views refresh on mutations, reconnect and focus; all share the same client. */
export function useApiQuery<T>(path: string, enabled = true) {
  const policy = readPolicy(path.split("?")[0]);
  return useQuery<T>({
    queryKey: ["view", cacheSession().scope, policy?.group || "live", path],
    queryFn: ({ signal }) => apiRequest<T>(path, { signal, cache: "no-store" }),
    staleTime: policy?.ttl ?? 0,
    gcTime: policy ? 300_000 : 0,
    enabled,
  });
}
