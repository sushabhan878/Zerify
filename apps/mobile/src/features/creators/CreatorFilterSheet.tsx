import React, { useState } from 'react';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useOnOpen } from '@/hooks/useSheetState';
import type { CreatorProfile } from '@/services/directory.service';
import { Button, ChipGroup, Field, Input, Select, Sheet, SliderField, Toggle, platformName } from '@/ui';
import { getCurrencySymbol } from '@/utils/currency';
import { NO_FILTERS, SORTS, TIERS, platformsOf, type CreatorFilters, type CreatorSort } from './creator';

const unique = (values: (string | null | undefined)[]) => [...new Set(values.filter((value): value is string => !!value))].sort();

/** Only offers values that at least one creator has, so a filter never leads to a guaranteed empty list. */
export function CreatorFilterSheet({ open, creators, filters, sort, onClose, onApply }: { open: boolean; creators: CreatorProfile[]; filters: CreatorFilters; sort: CreatorSort; onClose: () => void; onApply: (filters: CreatorFilters, sort: CreatorSort) => void }) {
  const { currency } = useCurrency();
  const [draft, setDraft] = useState(filters);
  const [order, setOrder] = useState(sort);
  useOnOpen(open, () => { setDraft(filters); setOrder(sort); });
  const set = (patch: Partial<CreatorFilters>) => setDraft((current) => ({ ...current, ...patch }));
  const pick = (key: 'platform' | 'tier' | 'format') => (value: string) => set({ [key]: draft[key] === value ? '' : value });
  const withAll = (values: string[], label: string) => [{ value: '', label }, ...values.map((value) => ({ value, label: value }))];
  return (
    <Sheet open={open} onClose={onClose} tall title="Filter creators" footer={<><Button flex variant="outline" title="Reset" onPress={() => { setDraft(NO_FILTERS); setOrder('followers'); }} /><Button flex title="Show creators" onPress={() => { onApply(draft, order); onClose(); }} /></>}>
      <Select label="Sort by" options={SORTS} value={order} onChange={(value) => setOrder(value as CreatorSort)} />
      <Select label="Category" options={withAll(unique(creators.flatMap((creator) => creator.niches ?? [])), 'All categories')} value={draft.category} placeholder="All categories" onChange={(category) => set({ category })} />
      <Select label="Location" options={withAll(unique(creators.map((creator) => creator.location)), 'Anywhere')} value={draft.location} placeholder="Anywhere" onChange={(location) => set({ location })} />
      <Field label="Platform"><ChipGroup options={unique(creators.flatMap(platformsOf)).map((value) => ({ value, label: platformName(value) }))} selected={[draft.platform]} onToggle={pick('platform')} /></Field>
      <Field label="Audience size"><ChipGroup options={TIERS} selected={[draft.tier]} onToggle={pick('tier')} /></Field>
      <Field label="Content format"><ChipGroup options={unique(creators.flatMap((creator) => creator.collaborationTypes ?? []))} selected={[draft.format]} onToggle={pick('format')} /></Field>
      <SliderField label="Minimum engagement" min={0} max={10} step={0.5} value={draft.engagement} onChange={(engagement) => set({ engagement })} display={draft.engagement ? `${draft.engagement}%+` : 'Any'} minLabel="Any" maxLabel="10%" />
      <Input label={`Highest starting rate (${currency})`} prefix={getCurrencySymbol(currency)} keyboardType="number-pad" value={draft.maxRate} onChangeText={(value) => set({ maxRate: value.replace(/[^\d]/g, '') })} placeholder="No limit" />
      <Toggle label="Verified accounts only" description="At least one account carries the platform’s verified badge" value={draft.verified} onChange={(verified) => set({ verified })} />
    </Sheet>
  );
}
