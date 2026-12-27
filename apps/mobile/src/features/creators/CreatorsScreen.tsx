import React, { useCallback, useMemo, useState } from 'react';
import { SlidersHorizontal, Users } from 'lucide-react-native';
import { router } from 'expo-router';
import { FlatList, RefreshControl } from 'react-native';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import { DirectoryService, type CreatorProfile } from '@/services/directory.service';
import { space, useTheme } from '@/theme';
import { Chip, CONTENT_MAX_WIDTH, EmptyState, ErrorState, Headline, Row, Screen, SearchInput, SkeletonCards, Stack, Text } from '@/ui';
import { plural } from '@/utils/text';
import { NO_FILTERS, SORTS, countFilters, findCreators, type CreatorSort } from './creator';
import { CreatorCard } from './CreatorCard';
import { CreatorFilterSheet } from './CreatorFilterSheet';
import { InviteSheet } from './InviteSheet';
import { useSavedCreators } from './useSavedCreators';

/** The creator directory, or only the bookmarked ones with `savedOnly`. */
export function CreatorsScreen({ savedOnly }: { savedOnly?: boolean }) {
  const { colors } = useTheme();
  const { convert } = useCurrency();
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState(NO_FILTERS);
  const [sort, setSort] = useState<CreatorSort>('followers');
  const [filtering, setFiltering] = useState(false);
  const [invite, setInvite] = useState<CreatorProfile | null>(null);
  const saved = useSavedCreators();
  const query = useApi<CreatorProfile[]>(savedOnly ? ['brand', 'saved-creators'] : ['creators'], savedOnly ? DirectoryService.savedCreators : DirectoryService.creators);
  const creators = useMemo(() => query.data ?? [], [query.data]);
  const shown = useMemo(() => findCreators(creators, search, filters, sort, (creator) => convert(creator.minPricePerReel || 0, creator.currency)), [creators, search, filters, sort, convert]);
  const count = countFilters(filters);
  const toggle = saved.toggle;
  const invitePerson = useCallback((creator: CreatorProfile) => setInvite(creator), []);
  const reset = () => { setSearch(''); setFilters(NO_FILTERS); };

  const header = (
    <Stack>
      <Headline align="left" size={25} highlight="Creators">{savedOnly ? 'Saved' : 'Find'}</Headline>
      <Row><SearchInput value={search} onChangeText={setSearch} placeholder="Search name, niche, city" /></Row>
      <Row justify="space-between">
        <Chip icon={SlidersHorizontal} label={count ? `Filters (${count})` : 'Filters'} selected={count > 0} onPress={() => setFiltering(true)} />
        <Text size={12.5} color="muted" lines={1}>{query.data ? `${plural(shown.length, 'creator')} · ${SORTS.find((item) => item.value === sort)?.label}` : 'Finding creators…'}</Text>
      </Row>
    </Stack>
  );
  const empty = query.isPending ? <SkeletonCards count={3} height={255} />
    : query.isError && !query.data ? <ErrorState message={messageOf(query.error)} onRetry={() => void query.refetch()} />
      : savedOnly && !creators.length ? <EmptyState icon={Users} title="No saved creators yet" message="Tap the bookmark on a creator to keep them here." action={{ title: 'Find creators', onPress: () => router.navigate('/creators') }} />
        : <EmptyState icon={Users} title="No creators found" message="Try a different search or fewer filters." action={{ title: 'Clear search and filters', onPress: reset }} />;
  return (
    <Screen scroll={false}>
      <FlatList
        data={shown}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <CreatorCard creator={item} saved={saved.has(item.id)} onSave={toggle} onInvite={invitePerson} />}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxxl, gap: space.md, width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        initialNumToRender={6}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.accent} colors={[colors.accent]} />}
      />
      <CreatorFilterSheet open={filtering} creators={creators} filters={filters} sort={sort} onClose={() => setFiltering(false)} onApply={(next, order) => { setFilters(next); setSort(order); }} />
      <InviteSheet creator={invite} onClose={() => setInvite(null)} />
    </Screen>
  );
}
