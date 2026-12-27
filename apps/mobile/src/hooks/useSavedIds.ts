import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { prefs } from '@/lib/storage';

const listeners = new Map<string, Set<(ids: string[]) => void>>();

/** Bookmarks kept on this phone, separately for each account. Every screen showing them stays in step. */
export function useSavedIds(name: string) {
  const { user } = useAuth();
  const key = `${name}_${user?.id ?? 'guest'}`;
  const [ids, setIds] = useState<string[]>([]);

  useEffect(() => {
    let current = true;
    void prefs.get(key).then((stored) => {
      if (!current) return;
      try { setIds(stored ? JSON.parse(stored) : []); } catch { setIds([]); }
    });
    const group = listeners.get(key) ?? new Set();
    listeners.set(key, group.add(setIds));
    return () => { current = false; group.delete(setIds); };
  }, [key]);

  const toggle = useCallback((id: string) => {
    const next = ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id];
    void prefs.set(key, JSON.stringify(next));
    listeners.get(key)?.forEach((update) => update(next));
  }, [ids, key]);

  return { ids, toggle, has: (id: string) => ids.includes(id) };
}
