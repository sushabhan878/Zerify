import React from 'react';
import { TagInput } from '@/features/shared/TagInput';
import { ProfileService } from '@/services/profile.service';
import { Card, ChipGroup, Field, Input, Select, Toggle } from '@/ui';
import { SaveBar } from './SaveBar';
import { useSettingsForm, withExtras, type FormProps } from './useSettingsForm';

const NICHES = ['Tech & AI', 'Fashion & Beauty', 'Fitness & Health', 'Lifestyle & Travel', 'Gaming & Esports', 'Food & Cooking', 'Business & Finance', 'Entertainment & Vlogs', 'Education & Career', 'Photography & Art', 'Parenting & Family', 'Music & Dance', 'Automotive & Tech', 'Pets & Animals', 'Crypto & Web3', 'Home & Interior Design'];
const LANGUAGES = ['English', 'Hindi', 'Spanish', 'French', 'German', 'Japanese', 'Arabic'];
const WORK = ['Dedicated Video', 'Instagram Reel', 'TikTok Video', 'Integrated Sponsorship', 'Story Post (24h)', 'Product Unboxing', 'YouTube Short'];
const REPLIES = ['Within 1 hour', 'Within 6 hours', 'Within 24 hours', 'Within 48 hours', 'Within 3-5 days'];
const SOURCES = ['Instagram', 'YouTube', 'TikTok', 'Twitter / X', 'LinkedIn', 'Facebook', 'Threads', 'Reddit', 'Pinterest', 'Snapchat', { value: 'Word of Mouth', label: 'Friends or colleagues' }, { value: 'Creator Referral', label: 'Another creator' }, { value: 'Brand Partner', label: 'A brand or agency' }, { value: 'Google / Web Search', label: 'Web search' }, { value: 'Online Ad', label: 'Online ad' }, { value: 'Podcast / Media', label: 'Podcast or media' }, { value: 'Event / Conference', label: 'Event or creator summit' }, { value: 'Community Group', label: 'Discord, Telegram or WhatsApp' }, 'Other'];

export function CreatorWorkForm({ data, onDirty }: FormProps) {
  const state = useSettingsForm({
    initial: { niches: (data.niches || []) as string[], contentLanguages: (data.contentLanguages || []) as string[], collaborationTypes: (data.collaborationTypes || []) as string[], minPricePerReel: data.minPricePerReel ? String(data.minPricePerReel) : '', responseTime: data.responseTime || '', availableForBarter: !!data.availableForBarter, availableForRelocation: !!data.availableForRelocation, hearAboutUs: data.hearAboutUs || '' },
    check: (form) => (form.niches.length ? '' : 'Choose at least one niche so brands can find you.'),
    save: ({ minPricePerReel, ...form }) => ProfileService.updateCreator('creator-details', { ...form, ...(minPricePerReel ? { minPricePerReel: Number(minPricePerReel) } : {}) }),
    onDirty,
  });
  const { form, set, toggle } = state;
  return (
    <>
      <Card>
        <Field label="Your niches" required><ChipGroup options={withExtras(NICHES, form.niches)} selected={form.niches} onToggle={(value) => toggle('niches', value)} /></Field>
        <Field label="Content languages"><ChipGroup options={withExtras(LANGUAGES, form.contentLanguages)} selected={form.contentLanguages} onToggle={(value) => toggle('contentLanguages', value)} /></Field>
        <TagInput label="Add another language" values={[]} split={/,/} placeholder="e.g. Tamil" onChange={(added) => set({ contentLanguages: [...new Set([...form.contentLanguages, ...added])] })} />
        <Field label="Work you take on"><ChipGroup options={withExtras(WORK, form.collaborationTypes)} selected={form.collaborationTypes} onToggle={(value) => toggle('collaborationTypes', value)} /></Field>
      </Card>
      <Card>
        <Input label="Lowest price per reel" prefix="₹" keyboardType="number-pad" value={form.minPricePerReel} onChangeText={(text) => set({ minPricePerReel: text.replace(/\D/g, '').slice(0, 9) })} />
        <Select label="Usual reply time" options={REPLIES} value={form.responseTime} placeholder="Choose" onChange={(responseTime) => set({ responseTime })} />
        <Toggle label="Open to product exchange" description="Receive products instead of a fee" value={form.availableForBarter} onChange={(availableForBarter) => set({ availableForBarter })} />
        <Toggle label="Ready to travel" description="Available for shoots in other cities" value={form.availableForRelocation} onChange={(availableForRelocation) => set({ availableForRelocation })} />
        <Select label="How did you hear about us?" options={SOURCES} value={form.hearAboutUs} placeholder="Choose" onChange={(hearAboutUs) => set({ hearAboutUs })} />
      </Card>
      <SaveBar form={state} />
    </>
  );
}
