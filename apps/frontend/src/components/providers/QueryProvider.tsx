"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  cacheSession,
  getQueryClient,
  invalidateReadGroups,
} from "@/lib/query-cache";
import { clearProfileCache } from "@/lib/profile-cache";
import { clearMessageCache } from "@/lib/message-cache";
import type { ReadGroup } from "@/lib/cache-policy";

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [client] = useState(getQueryClient);
  const [scope, setScope] = useState(() => cacheSession().scope);
  const currentScope = useRef(scope);
  useEffect(() => {
    const sync = () => {
      const next = cacheSession().scope;
      if (currentScope.current === next) return;
      currentScope.current = next;
      clearProfileCache();
      clearMessageCache();
      setScope(next);
    };
    const storage = (event: StorageEvent) => {
      if (event.key === "zerify_social_connected_event")
        void invalidateReadGroups(["profiles", "directory", "campaigns"]);
      if (
        !event.key ||
        ["zerify_token", "token", "zerify_user"].includes(event.key)
      ) {
        sync();
        window.dispatchEvent(new Event("zerify_auth_change"));
      }
    };
    const social = () =>
      invalidateReadGroups(["profiles", "directory", "campaigns"]);
    const cacheUpdate = (event: Event) => {
      if ((event as CustomEvent<ReadGroup[]>).detail?.includes("profiles"))
        clearProfileCache();
    };
    const message = (event: MessageEvent) => {
      if (
        event.origin === window.location.origin &&
        event.data?.type === "ZERIFY_SOCIAL_CONNECTED"
      )
        void social();
    };
    window.addEventListener("zerify_auth_change", sync);
    window.addEventListener("storage", storage);
    window.addEventListener("zerify_social_connected", social);
    window.addEventListener("message", message);
    window.addEventListener("zerify_read_cache_update", cacheUpdate);
    let channel: BroadcastChannel | null = null;
    try {
      channel =
        typeof BroadcastChannel !== "undefined"
          ? new BroadcastChannel("zerify-read-cache")
          : null;
    } catch {}
    if (channel)
      channel.onmessage = (event) => {
        const groups = Array.isArray(event.data)
          ? event.data.filter((value: ReadGroup) =>
              [
                "directory",
                "campaigns",
                "profiles",
                "reviews",
                "reference",
              ].includes(value),
            )
          : [];
        invalidateReadGroups(groups, false);
      };
    return () => {
      window.removeEventListener("zerify_auth_change", sync);
      window.removeEventListener("storage", storage);
      window.removeEventListener("zerify_social_connected", social);
      window.removeEventListener("message", message);
      window.removeEventListener("zerify_read_cache_update", cacheUpdate);
      channel?.close();
    };
  }, []);
  return (
    <QueryClientProvider client={client}>
      <Fragment key={scope}>{children}</Fragment>
    </QueryClientProvider>
  );
}
