"use client";

import { useEffect, useRef, useState } from "react";
import type { ReadGroup } from "@/lib/cache-policy";

/** Keep existing form-heavy screens current while their reads migrate to query hooks. */
export function useReadRefresh(group: ReadGroup, refresh: () => unknown) {
  const current = useRef(refresh);
  current.current = refresh;
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const update = (event: Event) => {
      if (!(event as CustomEvent<ReadGroup[]>).detail?.includes(group)) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        void current.current();
      }, 50);
    };
    window.addEventListener("zerify_read_cache_update", update);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("zerify_read_cache_update", update);
    };
  }, [group]);
}

export function useReadRevision(group: ReadGroup) {
  const [revision, setRevision] = useState(0);
  useReadRefresh(group, () => setRevision((value) => value + 1));
  return revision;
}
