import React from 'react';
import { TagInput } from '@/features/shared/TagInput';
import { ProfileService } from '@/services/profile.service';
import { Card, Chip, ChipGroup, Field, Row } from '@/ui';
import { SaveBar } from './SaveBar';
import { useSettingsForm, withExtras, type FormProps } from './useSettingsForm';

const GOALS = ['Brand Awareness', 'Lead Generation', 'Sales & Conversions', 'User Acquisition', 'Content Creation', 'Product Launch', 'Community Building', 'App Downloads & Installs', 'Affiliate Marketing', 'Event Promotion', 'SEO & Backlinks', 'Influencer Seeding & Gifting'];
const PLATFORMS = ['Instagram', 'YouTube', 'TikTok', 'LinkedIn', 'Twitter', 'Facebook'];
const AGES = ['18-24', '25-34', '35-44', '45-54', '55+'];
const GENDERS = [{ value: 'All', label: 'All' }, { value: 'Female', label: 'Women' }, { value: 'Male', label: 'Men' }, { value: 'Non-Binary', label: 'Non-binary' }];
const PLACES = ['India', 'United States', 'Canada', 'United Kingdom', 'Australia', 'Germany', 'France', 'Japan', 'United Arab Emirates', 'Singapore', 'Global / Worldwide'];
const INTERESTS = ['Fashion & Apparel', 'Tech & Gadgets', 'Fitness & Health', 'Beauty & Skincare', 'Gaming & Esports', 'Travel & Lifestyle', 'Food & Gourmet Dining', 'Finance & Investing', 'Artificial Intelligence & SaaS', 'E-Commerce & Shopping', 'Luxury & Designer Goods', 'Jewelry & Accessories', 'Wellness & Yoga', 'Parenting & Family', 'Pets & Animal Care', 'Home Decor & Interiors', 'Real Estate', 'Automotive & EV', 'Photography & Videography', 'Music & Podcasts', 'Movies & Entertainment', 'Education & EdTech', 'Business & Entrepreneurship', 'Clean Energy & Sustainability', 'Art & Creative Design', 'Sports & Athletics'];

export function GoalsForm({ data, onDirty }: FormProps) {
  const audience = data.targetAudience || {};
  const state = useSettingsForm({
    initial: { primaryGoals: (data.primaryGoals || []) as string[], targetPlatforms: (data.targetPlatforms || []) as string[], ageRanges: (audience.ageRanges || []) as string[], gender: (audience.gender || 'All') as string, locations: (audience.locations || []) as string[], interests: (audience.interests || []) as string[] },
    save: ({ primaryGoals, targetPlatforms, ...targetAudience }) => ProfileService.updateBrand('campaign-goals', { primaryGoals, targetPlatforms, targetAudience: { ...audience, ...targetAudience } }),
    onDirty,
  });
  const { form, set, toggle } = state;
  const chips = (key: 'primaryGoals' | 'targetPlatforms' | 'ageRanges' | 'locations' | 'interests', label: string, options: string[]) => <Field label={label}><ChipGroup options={withExtras(options, form[key])} selected={form[key]} onToggle={(value) => toggle(key, value)} /></Field>;
  return (
    <>
      <Card>
        {chips('primaryGoals', 'What do you want from campaigns?', GOALS)}
        <TagInput label="Add your own goal" values={[]} split={/,/} onChange={(added) => set({ primaryGoals: [...new Set([...form.primaryGoals, ...added])] })} />
        {chips('targetPlatforms', 'Platforms you care about', PLATFORMS)}
      </Card>
      <Card>
        {chips('ageRanges', 'Audience age', AGES)}
        <Field label="Audience gender"><Row wrap>{GENDERS.map((item) => <Chip key={item.value} label={item.label} selected={form.gender === item.value} onPress={() => set({ gender: item.value })} />)}</Row></Field>
        {chips('locations', 'Audience location', PLACES)}
        {chips('interests', 'Audience interests', INTERESTS)}
        <TagInput label="Add another interest" values={[]} split={/,/} onChange={(added) => set({ interests: [...new Set([...form.interests, ...added])] })} />
      </Card>
      <SaveBar form={state} />
    </>
  );
}
