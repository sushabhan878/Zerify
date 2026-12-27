import React, { useState } from 'react';
import { BRAND_INDUSTRIES } from '@/constants/industries';
import { ImageField } from '@/features/shared/ImageField';
import { TagInput } from '@/features/shared/TagInput';
import { ProfileService } from '@/services/profile.service';
import { Card, ChipGroup, Counter, Field, Input, Select } from '@/ui';
import { normalizeWebsite } from '@/utils/text';
import { SaveBar } from './SaveBar';
import { useSettingsForm, withExtras, type FormProps } from './useSettingsForm';

const VALUES = ['Sustainability', 'Inclusivity', 'Innovation', 'Quality', 'Affordability', 'Community', 'Transparency'];
const NETWORKS = [['instagram', 'Instagram'], ['linkedin', 'LinkedIn'], ['twitter', 'X (Twitter)'], ['youtube', 'YouTube']] as const;

export function CompanyForm({ data, onDirty }: FormProps) {
  const [uploading, setUploading] = useState(false);
  const known: string[] = BRAND_INDUSTRIES.map((item) => item.value);
  const state = useSettingsForm({
    initial: { logoUrl: data.logoUrl || '', companyName: data.companyName || '', website: data.website || '', industry: data.industry || '', location: data.location || '', foundedYear: data.foundedYear || '', description: data.description || '', brandValues: (data.brandValues || []) as string[], socialLinks: (data.socialLinks || {}) as Record<string, any> },
    check: (form) => (uploading ? 'Wait for the logo to finish uploading.' : !form.companyName.trim() ? 'Enter your company name.' : form.website.trim() && !normalizeWebsite(form.website) ? 'Enter a valid website, for example https://acmebrand.com.' : form.foundedYear && !(Number(form.foundedYear) >= 1700 && Number(form.foundedYear) <= new Date().getFullYear()) ? 'Enter a valid founding year.' : ''),
    save: (form) => ProfileService.updateBrand('company-info', { ...form, companyName: form.companyName.trim(), website: form.website.trim() ? normalizeWebsite(form.website) : '' }),
    onDirty,
  });
  const { form, set, toggle } = state;
  const links = (form.socialLinks.customLinks || []) as { id: string; platform: string; url: string }[];
  const setLinks = (urls: string[]) => set({ socialLinks: { ...form.socialLinks, customLinks: urls.map((url) => links.find((link) => link.url === url) || { id: `link_${url}`, platform: 'Other', url }) } });
  return (
    <>
      <Card>
        <ImageField label="Company logo" square height={120} value={form.logoUrl} onChange={(logoUrl) => set({ logoUrl })} onBusy={setUploading} />
        <Input label="Company name" required value={form.companyName} onChangeText={(companyName) => set({ companyName })} />
        <Input label="Website" keyboardType="url" autoCapitalize="none" autoCorrect={false} value={form.website} onChangeText={(website) => set({ website })} placeholder="https://acmebrand.com" />
        <Select label="Industry" options={known.includes(form.industry) || !form.industry ? BRAND_INDUSTRIES : [{ value: form.industry, label: form.industry }, ...BRAND_INDUSTRIES]} value={form.industry} placeholder="Choose an industry" onChange={(industry) => set({ industry })} />
        <Input label="Head office" value={form.location} onChangeText={(location) => set({ location })} placeholder="City, country" />
        <Input label="Founded in" keyboardType="number-pad" value={form.foundedYear} onChangeText={(text) => set({ foundedYear: text.replace(/\D/g, '').slice(0, 4) })} placeholder="e.g. 2019" />
        <Input label="About the company" multiline maxLength={2000} right={<Counter value={form.description} max={2000} />} value={form.description} onChangeText={(description) => set({ description })} />
        <Field label="Brand values"><ChipGroup options={withExtras(VALUES, form.brandValues)} selected={form.brandValues} onToggle={(value) => toggle('brandValues', value)} /></Field>
      </Card>
      <Card>
        {NETWORKS.map(([key, label]) => <Input key={key} label={label} keyboardType="url" autoCapitalize="none" autoCorrect={false} value={form.socialLinks[key] || ''} onChangeText={(value) => set({ socialLinks: { ...form.socialLinks, [key]: value.trim() } })} placeholder="Profile link or username" />)}
        <TagInput label="Other links" keyboardType="url" placeholder="https://…" values={links.map((link) => link.url)} clean={normalizeWebsite} problem="Enter a full web address." onChange={setLinks} />
      </Card>
      <SaveBar form={state} />
    </>
  );
}
