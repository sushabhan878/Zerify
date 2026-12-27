import React from 'react';
import { ChipGroup, Field, Select, SliderField, Toggle, platformName } from '@/ui';
import { textOf, toggleIn, type StepProps } from './BasicSteps';
import type { Form } from './form';

export const PLATFORMS = ['INSTAGRAM', 'YOUTUBE', 'TIKTOK', 'LINKEDIN', 'TWITTER', 'TWITCH', 'PINTEREST', 'THREADS'];
const ANYWHERE = 'Global / Anywhere';
const COUNTRIES = [ANYWHERE, 'India', 'United States', 'United Kingdom', 'Canada', 'Australia', 'Germany', 'France', 'Japan', 'Brazil', 'United Arab Emirates', 'Singapore', 'Netherlands', 'Spain', 'Italy', 'Mexico'];
const FOLLOWERS = [
  { value: '', label: 'Any size' }, { value: '1000', label: '1,000 or more' }, { value: '5000', label: '5,000 or more' }, { value: '10000', label: '10,000 or more' }, { value: '25000', label: '25,000 or more' },
  { value: '50000', label: '50,000 or more' }, { value: '100000', label: '1 lakh or more' }, { value: '250000', label: '2.5 lakh or more' }, { value: '500000', label: '5 lakh or more' }, { value: '1000000', label: '10 lakh or more' },
];

export function CreatorStep({ form, set }: StepProps) {
  const { requirements } = form;
  const { social } = requirements;
  const countries: string[] = requirements.influencer?.countries ?? [];
  const setRules = (patch: Form) => set({ requirements: { ...requirements, ...patch } });
  const setSocial = (patch: Form) => setRules({ social: { ...social, ...patch } });
  const engagement = Number(social.minEngagementRate) || 0;
  const minimum = textOf(social.minFollowers);
  const sizes = FOLLOWERS.some((option) => option.value === minimum) ? FOLLOWERS : [...FOLLOWERS, { value: minimum, label: `${Number(minimum).toLocaleString('en-IN')} or more` }];
  /** “Anywhere” and a list of countries exclude each other. */
  const pickCountry = (country: string) => setRules({ influencer: { ...requirements.influencer, countries: country === ANYWHERE ? toggleIn(countries.filter((item) => item === ANYWHERE), ANYWHERE) : toggleIn(countries.filter((item) => item !== ANYWHERE), country) } });
  return (
    <>
      <Field label="Platforms" required hint="Where the content will be posted"><ChipGroup options={PLATFORMS.map((value) => ({ value, label: platformName(value) }))} selected={form.platforms} onToggle={(value) => set({ platforms: toggleIn(form.platforms, value) })} /></Field>
      <Select label="Minimum followers" options={sizes} value={minimum} placeholder="Any size" onChange={(value) => setSocial({ minFollowers: value ? Number(value) : '' })} />
      <SliderField label="Minimum engagement rate" min={0} max={5} step={0.5} value={engagement} onChange={(value) => setSocial({ minEngagementRate: value || '' })} display={engagement ? `${engagement}%` : 'Any'} minLabel="Any" maxLabel="5%" />
      <Field label="Creator location"><ChipGroup options={[...new Set([...COUNTRIES, ...countries])]} selected={countries} onToggle={pickCountry} /></Field>
      <Toggle label="Verified accounts only" description="The platform’s own verified badge" value={!!social.verifiedOnly} onChange={(verifiedOnly) => setSocial({ verifiedOnly })} />
      <Toggle label="Only accept creators who match" description="Others can see the campaign but cannot apply" value={!!requirements.strictEligibility} onChange={(strictEligibility) => setRules({ strictEligibility })} />
    </>
  );
}
