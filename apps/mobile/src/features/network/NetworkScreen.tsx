import React, { useState } from 'react';
import { Building2, Handshake, MapPin, Repeat, Wallet } from 'lucide-react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import { DeliverableService } from '@/services/deliverable.service';
import { NetworkService, type BrandPartner, type RelationshipTag } from '@/services/network.service';
import { space, useTheme } from '@/theme';
import { Avatar, Button, Card, ChipGroup, EmptyState, ErrorState, Field, KpiGrid, LinkRow, Rating, Row, Screen, SearchInput, SkeletonCards, Stack, StatCell, Tabs, Text, useToast } from '@/ui';
import { plural } from '@/utils/text';
import { releasedFees } from '../workspace/collaboration';

const TAGS: { value: RelationshipTag; label: string }[] = [{ value: 'PREFERRED', label: 'Preferred' }, { value: 'REPEAT_SPONSOR', label: 'Repeat sponsor' }, { value: 'COMPLETED', label: 'Completed' }];
const TONES = { PREFERRED: 'purple', REPEAT_SPONSOR: 'blue', COMPLETED: 'emerald' } as const;
type Tab = 'ALL' | RelationshipTag;

function PartnerCard({ partner, earned, onTag }: { partner: BrandPartner; earned: string; onTag: (tag: RelationshipTag) => void }) {
  const { colors } = useTheme();
  return (
    <Card pill={{ label: TAGS.find((tag) => tag.value === partner.relationshipTag)?.label || 'Partner', tone: TONES[partner.relationshipTag] ?? 'slate' }}>
      <Row gap={space.md}>
        <Avatar square uri={partner.logoUrl} name={partner.name} size={46} />
        <Stack gap={3} style={{ flex: 1, minWidth: 0 }}>
          <Text size={15.5} weight="extrabold" lines={1}>{partner.name}</Text>
          <Text size={12} weight="semibold" color="accent" lines={1}>{partner.industry || 'Brand'}</Text>
          {partner.location ? <Row gap={4}><MapPin size={12} color={colors.textMuted} /><Text size={12} color="muted" lines={1}>{partner.location}</Text></Row> : null}
        </Stack>
        {partner.rating ? <Rating value={partner.rating} size={14} /> : null}
      </Row>
      <Row gap={space.sm}>
        <StatCell label="Campaigns" value={String(partner.totalDeals)} />
        <StatCell label="Earned" value={earned} />
        <StatCell label="Last worked" value={partner.lastWorked || '—'} />
      </Row>
      {partner.pastCampaignsList?.length ? <Text size={12.5} color="muted">{`Past work: ${partner.pastCampaignsList.join(', ')}`}</Text> : null}
      <LinkRow url={partner.website} />
      <Field label="Relationship"><ChipGroup options={TAGS} selected={[partner.relationshipTag]} onToggle={(tag) => { if (tag !== partner.relationshipTag) onTag(tag as RelationshipTag); }} /></Field>
      <Button variant="soft" title="View company" onPress={() => router.push(`/company/${partner.brandProfileId}`)} />
    </Card>
  );
}

export function NetworkScreen() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { convert, format } = useCurrency();
  const [tab, setTab] = useState<Tab>('ALL');
  const [search, setSearch] = useState('');
  const query = useApi(['my-network'], NetworkService.list);
  const work = useApi(['my-collaborations'], DeliverableService.getMyCollaborations);
  const partners = query.data ?? [];
  const tagMutation = useMutation({
    mutationFn: ({ id, tag }: { id: string; tag: RelationshipTag }) => NetworkService.setTag(id, tag),
    onMutate: ({ id, tag }) => {
      const previous = queryClient.getQueryData<BrandPartner[]>(['my-network']);
      queryClient.setQueryData<BrandPartner[]>(['my-network'], (items) => items?.map((item) => (item.id === id ? { ...item, relationshipTag: tag } : item)));
      return { previous };
    },
    onError: (error, _variables, context) => { queryClient.setQueryData(['my-network'], context?.previous); toast.error(messageOf(error)); },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['my-network'] }),
  });
  const earned = (partner: BrandPartner) => Math.max(
    (partner.paidByCurrency ?? []).reduce((sum, paid) => sum + convert(paid.amount, paid.currency), 0),
    releasedFees((work.data ?? []).filter((item: any) => item.campaign?.brandProfileId === partner.brandProfileId), convert),
  );
  const inThisTab = partners.filter((partner) => tab === 'ALL' || partner.relationshipTag === tab);
  const term = search.trim().toLowerCase();
  const shown = inThisTab.filter((partner) => `${partner.name} ${partner.industry} ${partner.contactPerson}`.toLowerCase().includes(term));
  const repeat = partners.filter((partner) => partner.totalDeals >= 2).length;
  const deals = inThisTab.reduce((sum, partner) => sum + partner.totalDeals, 0);

  return (
    <Screen title="My" highlight="Network" subtitle="Brands you have worked with" onRefresh={() => Promise.all([query.refetch(), work.refetch()])}>
      <KpiGrid
        loading={query.isPending || work.isPending}
        items={[
          { label: 'Brand partners', value: String(inThisTab.length), hint: 'In this tab', icon: Building2, tone: 'purple' },
          { label: 'Total earned', value: format(inThisTab.reduce((sum, partner) => sum + earned(partner), 0)), hint: 'Credited to your balance', icon: Wallet, tone: 'emerald' },
          { label: 'Campaigns done', value: String(deals), hint: plural(inThisTab.length, 'brand'), icon: Handshake, tone: 'blue' },
          { label: 'Repeat rate', value: partners.length ? `${Math.round((repeat / partners.length) * 100)}%` : '—', hint: `${repeat} of ${partners.length} returned`, icon: Repeat, tone: 'pink' },
        ]}
      />
      <Tabs<Tab> items={[{ value: 'ALL', label: 'All partners' }, ...TAGS].map((item) => ({ ...item, count: partners.filter((partner) => item.value === 'ALL' || partner.relationshipTag === item.value).length })) as any} value={tab} onChange={setTab} />
      <Row><SearchInput value={search} onChangeText={setSearch} placeholder="Search company or industry" /></Row>
      {query.isPending || work.isPending ? <SkeletonCards count={2} height={280} />
        : query.isError && !query.data ? <ErrorState message={messageOf(query.error)} onRetry={() => void query.refetch()} />
          : !shown.length ? <EmptyState icon={Building2} title={partners.length ? 'No partners match' : 'No brand partners yet'} message={partners.length ? 'Try another tab or search.' : 'Brands appear here after you complete a campaign with them.'} />
            : shown.map((partner) => <PartnerCard key={partner.id} partner={partner} earned={format(earned(partner))} onTag={(tag) => tagMutation.mutate({ id: partner.id, tag })} />)}
    </Screen>
  );
}
