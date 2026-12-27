import React from 'react';
import { ProfileService } from '@/services/profile.service';
import { Card, Chip, ChipGroup, Field, Row, Select, SliderField, Toggle } from '@/ui';
import { CURRENCY_BUDGET_RANGES } from '@/utils/budgetRanges';
import { SaveBar } from './SaveBar';
import { useSettingsForm, withExtras, type FormProps } from './useSettingsForm';

const TIERS = ['Nano', 'Micro', 'Mid', 'Macro', 'Mega'];
const PLACES = ['India', 'USA', 'Canada', 'UK', 'Australia', 'Germany', 'France', 'Global'];
const GENDERS = [{ value: 'Any', label: 'Any' }, { value: 'Female', label: 'Women' }, { value: 'Male', label: 'Men' }, { value: 'Non-Binary', label: 'Non-binary' }];
const FREQUENCIES = ['One-time Campaign', 'Monthly Recurring', 'Quarterly Campaigns', 'Ongoing Partnership'];

export function TargetCreatorsForm({ data, onDirty }: FormProps) {
  const state = useSettingsForm({
    initial: { creatorTiers: (data.creatorTiers || []) as string[], creatorLocations: (data.creatorLocations || []) as string[], preferredCreatorGender: (data.preferredCreatorGender || 'Any') as string, verifiedOnly: !!data.verifiedOnly, minEngagementRate: Number(data.minEngagementRate) || 0, campaignBudget: (data.campaignBudget || '') as string, campaignFrequency: (data.campaignFrequency || '') as string },
    save: (form) => ProfileService.updateBrand('target-influencers', form),
    onDirty,
  });
  const { form, set, toggle } = state;
  const budgets = CURRENCY_BUDGET_RANGES.INR.map(({ value, label, tierDescription }) => ({ value, label, description: tierDescription }));
  const keep = <O extends { value: string }>(options: O[], value: string) => (!value || options.some((option) => option.value === value) ? options : [{ value, label: value }, ...options]);
  return (
    <>
      <Card>
        <Field label="Creator size"><ChipGroup options={TIERS} selected={form.creatorTiers} onToggle={(value) => toggle('creatorTiers', value)} /></Field>
        <Field label="Creator location"><ChipGroup options={withExtras(PLACES, form.creatorLocations)} selected={form.creatorLocations} onToggle={(value) => toggle('creatorLocations', value)} /></Field>
        <Field label="Creator gender"><Row wrap>{GENDERS.map((item) => <Chip key={item.value} label={item.label} selected={form.preferredCreatorGender === item.value} onPress={() => set({ preferredCreatorGender: item.value })} />)}</Row></Field>
        <SliderField label="Lowest engagement rate" value={form.minEngagementRate} min={0} max={15} step={0.5} display={`${form.minEngagementRate}%`} onChange={(minEngagementRate) => set({ minEngagementRate })} />
        <Toggle label="Verified creators only" value={form.verifiedOnly} onChange={(verifiedOnly) => set({ verifiedOnly })} />
      </Card>
      <Card>
        <Select label="Usual campaign budget" options={keep(budgets, form.campaignBudget)} value={form.campaignBudget} placeholder="Choose a range" onChange={(campaignBudget) => set({ campaignBudget })} />
        <Select label="How often do you run campaigns?" options={keep(FREQUENCIES.map((value) => ({ value, label: value })), form.campaignFrequency)} value={form.campaignFrequency} placeholder="Choose" onChange={(campaignFrequency) => set({ campaignFrequency })} />
      </Card>
      <SaveBar form={state} />
    </>
  );
}
