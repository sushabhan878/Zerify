import React, { useState } from 'react';
import { ALL_INDUSTRIES_GROUPED } from '@/constants/categories';
import { useOnOpen } from '@/hooks/useSheetState';
import { Button, ChipGroup, Field, Select, Sheet, Toggle } from '@/ui';
import { BUDGETS, MATCHES, NO_FILTERS, PLATFORMS, SORTS, TIERS, TYPES, type DiscoverFilters } from './query';

const CATEGORIES = [{ value: '', label: 'All categories' }, ...ALL_INDUSTRIES_GROUPED.flatMap((group) => [
  { value: group.category, label: group.category, description: 'Whole category' },
  ...group.items.filter((item) => item !== group.category).map((item) => ({ value: item, label: item, description: group.category })),
])].filter((option, index, list) => list.findIndex((other) => other.value === option.value) === index);

export function FilterSheet({ open, value, onClose, onApply }: { open: boolean; value: DiscoverFilters; onClose: () => void; onApply: (filters: DiscoverFilters) => void }) {
  const [draft, setDraft] = useState(value);
  useOnOpen(open, () => setDraft(value));
  const pick = (key: 'budget' | 'match' | 'platform' | 'type' | 'tier') => (next: string) => setDraft((current) => ({ ...current, [key]: current[key] === next ? '' : next }));

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Filters"
      subtitle="Narrow down campaigns that fit you"
      tall
      footer={
        <>
          <Button flex variant="outline" title="Reset" onPress={() => { onApply({ ...NO_FILTERS, sort: value.sort }); onClose(); }} />
          <Button flex title="Show results" onPress={() => { onApply(draft); onClose(); }} />
        </>
      }
    >
      <Select label="Sort by" options={SORTS} value={draft.sort} onChange={(sort) => setDraft({ ...draft, sort })} />
      <Select label="Category" options={CATEGORIES} value={draft.category} placeholder="All categories" onChange={(category) => setDraft({ ...draft, category })} />
      <Field label="Platform"><ChipGroup options={PLATFORMS} selected={[draft.platform]} onToggle={pick('platform')} /></Field>
      <Field label="Campaign budget"><ChipGroup options={BUDGETS} selected={[draft.budget]} onToggle={pick('budget')} /></Field>
      <Field label="Match score"><ChipGroup options={MATCHES} selected={[draft.match]} onToggle={pick('match')} /></Field>
      <Field label="Content type"><ChipGroup options={TYPES} selected={[draft.type]} onToggle={pick('type')} /></Field>
      <Field label="Creator size"><ChipGroup options={TIERS} selected={[draft.tier]} onToggle={pick('tier')} /></Field>
      <Toggle label="Verified brands only" description="Brands checked by Zerify" value={draft.verifiedOnly} onChange={(verifiedOnly) => setDraft({ ...draft, verifiedOnly })} />
      <Toggle label="Funded campaigns only" description="Funding is already recorded in Zerify" value={draft.fundedOnly} onChange={(fundedOnly) => setDraft({ ...draft, fundedOnly })} />
    </Sheet>
  );
}
