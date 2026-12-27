import React from 'react';
import { ALL_INDUSTRIES_GROUPED, SUGGESTED_OBJECTIVE_TAGS } from '@/constants/categories';
import { ChipGroup, Counter, DateField, Field, Input, Notice, Select, Stack, Toggle } from '@/ui';
import { toDateKey } from '@/utils/dates';
import { ImageField } from '../shared/ImageField';
import type { Form } from './form';

export interface StepProps { form: Form; set: (patch: Form) => void; onBusy: (busy: boolean) => void }

const INDUSTRIES = ALL_INDUSTRIES_GROUPED.flatMap((group) => group.items.map((item) => ({ value: item, label: item, description: group.category }))).filter((option, index, all) => all.findIndex((other) => other.value === option.value) === index);
export const PRODUCT_TYPES = [
  { value: 'PHYSICAL', label: 'Physical product', description: 'Shipped to creators for unboxing and reviews' },
  { value: 'DIGITAL_SAAS', label: 'Digital or SaaS access', description: 'A login, key or premium web access' },
  { value: 'MOBILE_APP', label: 'Mobile app or game', description: 'An install, a demo or gameplay' },
  { value: 'SERVICE_EXPERIENCE', label: 'Service or experience', description: 'An event, consultation, stay or visit' },
];
export const digits = (value: string, max = 10) => value.replace(/[^\d]/g, '').slice(0, max);
export const textOf = (value: unknown) => (value === null || value === undefined ? '' : String(value));
export const nextDay = (key: string) => { const [year, month, day] = key.split('-').map(Number); return toDateKey(new Date(year, month - 1, day + 1)); };
export const toggleIn = (list: string[] = [], value: string) => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);

export function BasicsStep({ form, set, onBusy }: StepProps) {
  const today = toDateKey(new Date());
  const goals: string[] = form.objective;
  /** Later dates move along when an earlier one passes them. */
  const setDates = (patch: Form) => {
    const next = { applicationDeadline: form.applicationDeadline, startDate: form.startDate, endDate: form.endDate, ...patch };
    if (next.startDate && next.applicationDeadline && next.startDate <= next.applicationDeadline) next.startDate = nextDay(next.applicationDeadline);
    const before = next.startDate || next.applicationDeadline;
    if (next.endDate && before && next.endDate <= before) next.endDate = nextDay(before);
    set(next);
  };
  return (
    <>
      <Input label="Campaign name" required maxLength={120} value={form.title} onChangeText={(title) => set({ title })} placeholder="e.g. Monsoon skincare launch" />
      <Select label="Industry" required options={INDUSTRIES} value={form.industry} placeholder="Choose an industry" onChange={(industry) => set({ industry })} />
      <Field label="Goals" required hint="Choose one or more"><ChipGroup options={[...new Set([...SUGGESTED_OBJECTIVE_TAGS, ...goals])]} selected={goals} onToggle={(goal) => set({ objective: toggleIn(goals, goal) })} /></Field>
      <Input label="Description and brief" required multiline maxLength={5000} right={<Counter value={form.description} max={5000} />} value={form.description} onChangeText={(description) => set({ description })} placeholder="What is the campaign about, who is it for, and what should creators say?" />
      <ImageField label="Cover image" hint="JPEG, PNG or WebP, up to 10 MB" value={form.coverImageUrl} onChange={(coverImageUrl) => set({ coverImageUrl })} onBusy={onBusy} />
      <DateField label="Applications close" value={form.applicationDeadline} min={today} onChange={(applicationDeadline) => setDates({ applicationDeadline })} />
      <DateField label="Campaign starts" value={form.startDate} min={form.applicationDeadline ? nextDay(form.applicationDeadline) : today} onChange={(startDate) => setDates({ startDate })} />
      <DateField label="Campaign ends" value={form.endDate} min={nextDay(form.startDate || form.applicationDeadline || today)} onChange={(endDate) => setDates({ endDate })} />
    </>
  );
}

export function ProductStep({ form, set }: StepProps) {
  return (
    <>
      <Select label="What are you promoting?" required options={PRODUCT_TYPES} value={form.productType} placeholder="Choose a type" onChange={(productType) => set({ productType })} />
      <Input label="Product or service name" required maxLength={150} value={form.productName} onChangeText={(productName) => set({ productName })} placeholder="e.g. Glow Serum 30 ml" />
      <Input label="Link for viewers" keyboardType="url" autoCapitalize="none" autoCorrect={false} value={form.landingPageUrl} onChangeText={(landingPageUrl) => set({ landingPageUrl })} placeholder="https://" />
      <Toggle label="Creators get the product free" description="They keep it, in addition to their fee" value={!!form.hasFreeProduct} onChange={(hasFreeProduct) => set({ hasFreeProduct })} />
      {form.hasFreeProduct ? (
        <Stack>
          <Input label="Retail value (INR)" required prefix="₹" keyboardType="number-pad" value={textOf(form.freeProductValue)} onChangeText={(value) => set({ freeProductValue: digits(value) })} placeholder="e.g. 1500" />
          <Input label="Delivery details" multiline maxLength={2000} value={form.shippingDetails} onChangeText={(shippingDetails) => set({ shippingDetails })} placeholder="How and when creators receive it" />
        </Stack>
      ) : null}
      <Input label="How to use or show it" multiline maxLength={3000} value={form.productInstructions} onChangeText={(productInstructions) => set({ productInstructions })} placeholder="Steps, key features, things to avoid" />
      <Notice tone="blue">Creators see this in the campaign brief before they apply.</Notice>
    </>
  );
}
