import React, { useCallback, useDeferredValue, useMemo, useState } from 'react';
import { Bookmark, Compass, SlidersHorizontal } from 'lucide-react-native';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ActivityIndicator, FlatList, RefreshControl, View } from 'react-native';
import { useDebounced } from '@/hooks/useDebounced';
import { useSavedIds } from '@/hooks/useSavedIds';
import { messageOf } from '@/services/api';
import { CampaignService, type CampaignItem } from '@/services/campaign.service';
import { space, useTheme } from '@/theme';
import { Button, Chip, CONTENT_MAX_WIDTH, EmptyState, ErrorState, Headline, Row, Screen, SearchInput, SkeletonCards, Stack, Text } from '@/ui';
import { plural } from '@/utils/text';
import { ApplySheet } from './ApplySheet';
import { CampaignCard } from './CampaignCard';
import { FilterSheet } from './FilterSheet';
import { NO_FILTERS, SORTS, activeFilterCount, discoverParams, type DiscoverFilters } from './query';
import { useAppliedIds } from './useAppliedIds';

const PAGE_SIZE = 10;

export function DiscoverScreen() {
  const { colors } = useTheme();
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<DiscoverFilters>(NO_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [applyTo, setApplyTo] = useState<CampaignItem | null>(null);
  const saved = useSavedIds('saved_campaigns');
  const applied = useAppliedIds();
  const term = useDeferredValue(useDebounced(search));
  const params = useMemo(() => ({ ...discoverParams(filters, term), ids: savedOnly ? saved.ids : undefined }), [filters, term, savedOnly, saved.ids]);
  const nothingSaved = savedOnly && saved.ids.length === 0;

  const query = useInfiniteQuery({
    queryKey: ['discover', params],
    queryFn: ({ pageParam }) => CampaignService.discoverCampaigns({ ...params, page: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: ({ pagination }) => (pagination.page < pagination.totalPages ? pagination.page + 1 : undefined),
    placeholderData: keepPreviousData,
    enabled: !nothingSaved,
  });
  const campaigns = useMemo(() => {
    if (nothingSaved) return [];
    const seen = new Set<string>();
    return (query.data?.pages.flatMap((page) => page.campaigns) ?? []).filter(({ id }) => !seen.has(id) && seen.add(id));
  }, [query.data, nothingSaved]);
  const total = nothingSaved ? 0 : query.data?.pages[0]?.pagination.total;
  const count = activeFilterCount(filters);
  const open = useCallback((campaign: CampaignItem) => router.push(`/campaign/${campaign.id}`), []);

  const header = (
    <Stack gap={space.md} style={{ paddingBottom: space.xs }}>
      <Headline align="left" size={25} highlight="Campaigns">Discover</Headline>
      <Row><SearchInput value={search} onChangeText={setSearch} placeholder="Search campaigns, brands…" /></Row>
      <Row wrap>
        <Chip icon={SlidersHorizontal} label={count ? `Filters (${count})` : 'Filters'} selected={count > 0} onPress={() => setFiltersOpen(true)} />
        <Chip icon={Bookmark} label={saved.ids.length ? `Saved (${saved.ids.length})` : 'Saved'} selected={savedOnly} onPress={() => setSavedOnly((value) => !value)} />
        <Chip label="Best match" selected={filters.sort === 'BEST_MATCH'} onPress={() => setFilters({ ...filters, sort: filters.sort === 'BEST_MATCH' ? 'NEWEST' : 'BEST_MATCH' })} />
      </Row>
      <Text size={12.5} color="muted">{total === undefined ? 'Finding campaigns…' : `${plural(total, 'campaign')} · ${SORTS.find((item) => item.value === filters.sort)?.label}`}</Text>
    </Stack>
  );
  const empty = query.isError && !nothingSaved ? <ErrorState message={messageOf(query.error)} onRetry={() => void query.refetch()} />
    : query.isPending && !nothingSaved ? <SkeletonCards count={3} height={300} />
      : <EmptyState icon={savedOnly ? Bookmark : Compass} title={savedOnly ? 'No saved campaigns found' : 'No campaigns found'} message={savedOnly ? 'Tap the bookmark on any campaign to keep it here.' : 'Try a different search or remove some filters.'} action={savedOnly ? { title: 'Browse campaigns', onPress: () => setSavedOnly(false) } : count || search ? { title: 'Clear filters', onPress: () => { setFilters(NO_FILTERS); setSearch(''); } } : undefined} />;

  return (
    <Screen scroll={false}>
      <FlatList
        data={campaigns}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <CampaignCard campaign={item} applied={applied.has(item.id)} saved={saved.has(item.id)} onSave={saved.toggle} onOpen={open} onApply={setApplyTo} />}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={
          <View style={{ height: 56, justifyContent: 'center' }}>
            {query.isFetchingNextPage ? <ActivityIndicator color={colors.accent} /> : query.isFetchNextPageError ? <Button size="sm" variant="ghost" title="Could not load more. Try again" onPress={() => void query.fetchNextPage()} /> : null}
          </View>
        }
        contentContainerStyle={{ padding: space.lg, gap: space.md, width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        onEndReachedThreshold={0.6}
        onEndReached={() => { if (query.hasNextPage && !query.isFetching) void query.fetchNextPage(); }}
        refreshControl={<RefreshControl refreshing={query.isRefetching && !query.isFetchingNextPage && !query.isPlaceholderData} onRefresh={() => void query.refetch()} tintColor={colors.accent} colors={[colors.accent]} />}
      />
      <FilterSheet open={filtersOpen} value={filters} onClose={() => setFiltersOpen(false)} onApply={setFilters} />
      <ApplySheet campaign={applyTo} onClose={() => setApplyTo(null)} />
    </Screen>
  );
}
