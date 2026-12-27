import { useCallback, useEffect, useRef } from 'react';
import { QueryClient, focusManager, keepPreviousData, useQuery, type QueryKey } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { AppState, Platform } from 'react-native';
import { ApiError } from '@/services/api';

const STALE_MS = 20_000;

export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: STALE_MS,
        gcTime: 10 * 60_000,
        retry: (count, error) => count < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
      },
    },
  });

/** Queries refresh when the user returns to the app. */
export function watchAppFocus() {
  if (Platform.OS === 'web') return () => undefined;
  const subscription = AppState.addEventListener('change', (state) => focusManager.setFocused(state === 'active'));
  return () => subscription.remove();
}

/**
 * Screen data. Tabs stay mounted, so a stale query is refreshed each time its screen gains focus.
 * Old data stays on screen while filters change, which avoids a jump back to placeholders.
 */
export function useApi<T>(key: QueryKey, queryFn: () => Promise<T>, options: { enabled?: boolean; staleTime?: number } = {}) {
  const query = useQuery({ queryKey: key, queryFn, placeholderData: keepPreviousData, ...options });
  const latest = useRef(query);
  useEffect(() => { latest.current = query; });
  const enabled = options.enabled !== false;
  useFocusEffect(
    useCallback(() => {
      if (enabled && latest.current.isStale && latest.current.data !== undefined) void latest.current.refetch();
    }, [enabled]),
  );
  return query;
}
