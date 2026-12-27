import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Bookmark, Building2, MapPin, Send, SlidersHorizontal } from 'lucide-react-native';
import { router } from 'expo-router';
import { FlatList, Pressable, RefreshControl } from 'react-native';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useSavedIds } from '@/hooks/useSavedIds';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import { DirectoryService, type CompanyProfile } from '@/services/directory.service';
import { space, useTheme } from '@/theme';
import { Avatar, Button, Card, Chip, ChipGroup, CONTENT_MAX_WIDTH, EmptyState, ErrorState, Field, Headline, IconButton, Label, PlatformRow, Row, Screen, SearchInput, Select, Sheet, SkeletonCards, Stack, Text } from '@/ui';
import { plural } from '@/utils/text';
import { PitchSheet } from './PitchSheet';
import { budgetText } from './company';

const EMPTY = { industry: '', platform: '', tier: '' };

function CompanyCard({ company, saved, onSave, onPitch }: { company: CompanyProfile; saved: boolean; onSave: () => void; onPitch: () => void }) {
  const { colors } = useTheme();
  const { money } = useCurrency();
  const budget = budgetText(company, money);
  const open = () => router.push(`/company/${company.id}`);
  return (
    <Card>
      <Row gap={space.md}>
        <Pressable accessibilityRole="button" accessibilityLabel={`View ${company.companyName}`} onPress={open} style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Avatar square uri={company.logoUrl} name={company.companyName} size={50} />
          <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
            <Text size={16} weight="extrabold" lines={1}>{company.companyName}</Text>
            <Text size={12} weight="semibold" color="accent" lines={1}>{company.industry || 'Brand'}</Text>
            {company.location ? <Row gap={4}><MapPin size={12} color={colors.textMuted} /><Text size={12} color="muted" lines={1} style={{ flex: 1 }}>{company.location}</Text></Row> : null}
          </Stack>
        </Pressable>
        <IconButton icon={Bookmark} active={saved} label={saved ? 'Remove from saved' : 'Save company'} onPress={onSave} />
      </Row>
      <Text size={13} color="secondary" lines={2}>{company.description || 'This brand has not added a description yet.'}</Text>
      <Row justify="space-between" align="flex-end" gap={space.md} style={{ minHeight: 38 }}>
        <Stack gap={3} style={{ flex: 1, minWidth: 0 }}><Label>Campaign budget</Label><Text size={14.5} weight="extrabold" lines={1} adjustsFontSizeToFit>{budget || 'Not shared'}</Text></Stack>
        <PlatformRow platforms={company.targetPlatforms} size={20} />
      </Row>
      <Row gap={space.sm}><Button flex variant="outline" title="View details" iconRight={ArrowUpRight} onPress={open} /><Button flex icon={Send} title="Pitch brand" onPress={onPitch} /></Row>
    </Card>
  );
}

export function CompaniesScreen() {
  const { colors } = useTheme();
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState(EMPTY);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [pitch, setPitch] = useState<CompanyProfile | null>(null);
  const saved = useSavedIds('saved_companies');
  const query = useApi(['companies'], DirectoryService.companies);
  const companies = useMemo(() => query.data ?? [], [query.data]);
  const industries = useMemo(() => [...new Set(companies.map((company) => company.industry).filter((value): value is string => !!value))].sort(), [companies]);
  const platforms = useMemo(() => [...new Set(companies.flatMap((company) => company.targetPlatforms ?? []))].sort(), [companies]);
  const term = search.trim().toLowerCase();
  const shown = companies.filter((company) =>
    (!term || `${company.companyName} ${company.industry} ${company.location} ${company.description}`.toLowerCase().includes(term))
    && (!filters.industry || company.industry === filters.industry)
    && (!filters.platform || company.targetPlatforms?.includes(filters.platform))
    && (!filters.tier || company.creatorTiers?.some((tier) => tier.startsWith(filters.tier)))
    && (!savedOnly || saved.has(company.id)));
  const count = Object.values(filters).filter(Boolean).length;
  const toggle = (key: 'platform' | 'tier') => (value: string) => setFilters((current) => ({ ...current, [key]: current[key] === value ? '' : value }));

  const header = (
    <Stack>
      <Headline align="left" size={25} highlight="Companies">Discover</Headline>
      <Row><SearchInput value={search} onChangeText={setSearch} placeholder="Search brands, industry, location" /></Row>
      <Row wrap><Chip icon={SlidersHorizontal} label={count ? `Filters (${count})` : 'Filters'} selected={count > 0} onPress={() => setFiltersOpen(true)} /><Chip icon={Bookmark} label={saved.ids.length ? `Saved (${saved.ids.length})` : 'Saved'} selected={savedOnly} onPress={() => setSavedOnly((value) => !value)} /></Row>
      <Text size={12.5} color="muted">{query.data ? plural(shown.length, 'company', 'companies') : 'Finding companies…'}</Text>
    </Stack>
  );
  return (
    <Screen scroll={false}>
      <FlatList
        data={shown}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <CompanyCard company={item} saved={saved.has(item.id)} onSave={() => saved.toggle(item.id)} onPitch={() => setPitch(item)} />}
        ListHeaderComponent={header}
        ListEmptyComponent={query.isPending ? <SkeletonCards count={3} height={240} /> : query.isError && !query.data ? <ErrorState message={messageOf(query.error)} onRetry={() => void query.refetch()} /> : <EmptyState icon={Building2} title="No companies found" message={savedOnly ? 'Tap the bookmark on a company to keep it here.' : 'Try a different search or remove some filters.'} action={{ title: 'Show all companies', onPress: () => { setSearch(''); setFilters(EMPTY); setSavedOnly(false); } }} />}
        contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxxl, gap: space.md, width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.accent} colors={[colors.accent]} />}
      />
      <Sheet open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filters" footer={<><Button flex variant="outline" title="Reset" onPress={() => setFilters(EMPTY)} /><Button flex title={`Show ${shown.length}`} onPress={() => setFiltersOpen(false)} /></>}>
        <Select label="Industry" options={[{ value: '', label: 'All industries' }, ...industries.map((value) => ({ value, label: value }))]} value={filters.industry} placeholder="All industries" onChange={(industry) => setFilters({ ...filters, industry })} />
        {platforms.length ? <Field label="Platform"><ChipGroup options={platforms} selected={[filters.platform]} onToggle={toggle('platform')} /></Field> : null}
        <Field label="Creator size"><ChipGroup options={['Nano', 'Micro', 'Mid', 'Macro']} selected={[filters.tier]} onToggle={toggle('tier')} /></Field>
      </Sheet>
      <PitchSheet company={pitch} onClose={() => setPitch(null)} />
    </Screen>
  );
}
