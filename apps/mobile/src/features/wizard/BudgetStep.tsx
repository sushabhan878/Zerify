import React from 'react';
import { Input, Notice, Segmented, Select, Toggle, Field, InfoRow } from '@/ui';
import { formatCurrency } from '@/utils/currency';
import { digits, textOf, type StepProps } from './BasicSteps';

const MODELS = [
  { value: 'FIXED', label: 'Fixed fee', description: 'Every creator gets the same amount' },
  { value: 'NEGOTIABLE', label: 'Negotiable', description: 'Creators propose their own fee' },
  { value: 'PERFORMANCE_BASED', label: 'Performance based', description: 'Paid by views, clicks or sales' },
  { value: 'BARTER', label: 'Product barter', description: 'Creators receive the product, no cash' },
  { value: 'HYBRID', label: 'Fee and product', description: 'A fixed fee plus a free product' },
];
const METRICS = [{ value: 'CPM', label: 'CPM' }, { value: 'CPC', label: 'CPC' }, { value: 'CPA', label: 'CPA' }, { value: 'COMMISSION', label: 'Sales %' }];
const RATE: Record<string, string> = { CPM: 'Rate per 1,000 views', CPC: 'Rate per click', CPA: 'Rate per action', COMMISSION: 'Commission on sales' };

export function BudgetStep({ form, set }: StepProps) {
  const model = form.budgetPaymentModel as string;
  const cash = model !== 'BARTER';
  const same = model === 'FIXED' || model === 'HYBRID';
  const product = model === 'BARTER' || model === 'HYBRID';
  const performance = model === 'PERFORMANCE_BASED';
  const metric = form.performanceMetric || 'CPM';
  const amount = (key: string, label: string, extra: { required?: boolean; hint?: string; placeholder?: string } = {}) => <Input label={`${label} (INR)`} prefix="₹" keyboardType="number-pad" value={textOf(form[key])} onChangeText={(value) => set({ [key]: digits(value) })} {...extra} />;
  // Answers that belong to another model are cleared, so they are never published by mistake.
  const pick = (next: string) => set({
    budgetPaymentModel: next, budgetCurrency: 'INR', budgetMinPerInfluencer: '', budgetMaxPerInfluencer: '', performanceRate: '', performanceMetric: next === 'PERFORMANCE_BASED' ? 'CPM' : '',
    ...(next === 'BARTER' ? { budgetTotalAmount: '' } : {}), ...(next === 'BARTER' || next === 'HYBRID' ? { hasFreeProduct: true } : { barterItems: '', shippingCovered: false }),
  });
  const places = same && Number(form.budgetMinPerInfluencer) > 0 ? Math.floor(Number(form.budgetTotalAmount) / Number(form.budgetMinPerInfluencer)) : 0;
  return (
    <>
      <Select label="How are creators paid?" required options={MODELS} value={model} onChange={pick} />
      {same ? <Input label="Fee for each creator (INR)" required prefix="₹" keyboardType="number-pad" value={textOf(form.budgetMinPerInfluencer)} onChangeText={(value) => set({ budgetMinPerInfluencer: digits(value), budgetMaxPerInfluencer: digits(value) })} placeholder="e.g. 15000" /> : null}
      {performance ? (
        <>
          <Field label="Paid by"><Segmented items={METRICS} value={metric} onChange={(performanceMetric) => set({ performanceMetric })} /></Field>
          <Input label={RATE[metric]} prefix={metric === 'COMMISSION' ? undefined : '₹'} suffix={metric === 'COMMISSION' ? '%' : undefined} keyboardType="decimal-pad" value={textOf(form.performanceRate)} onChangeText={(value) => set({ performanceRate: value.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1').slice(0, 9) })} placeholder={metric === 'COMMISSION' ? 'e.g. 10' : 'e.g. 250'} />
          {amount('budgetMinPerInfluencer', 'Guaranteed base fee', { hint: 'Leave empty if there is none' })}
        </>
      ) : null}
      {model === 'NEGOTIABLE' || performance ? amount('budgetMaxPerInfluencer', 'Highest payout per creator', { hint: 'Leave empty for no limit' }) : null}
      {product ? (
        <>
          {amount('freeProductValue', 'Value of the product you send', { required: true, placeholder: 'e.g. 2500' })}
          <Input label="What creators receive" multiline maxLength={1000} value={form.barterItems} onChangeText={(barterItems) => set({ barterItems })} placeholder="e.g. Full skincare kit with 4 products" />
          <Toggle label="You pay for shipping" value={!!form.shippingCovered} onChange={(shippingCovered) => set({ shippingCovered })} />
        </>
      ) : null}
      {cash ? amount('budgetTotalAmount', 'Total budget', { required: true, placeholder: 'e.g. 150000' }) : null}
      {places > 0 ? <InfoRow label={`${formatCurrency(Number(form.budgetTotalAmount), 'INR')} covers`} value={`${places} ${places === 1 ? 'creator' : 'creators'}`} strong /> : null}
      {cash ? <Notice tone="blue">You add this money when you start the campaign. Publishing costs nothing.</Notice> : null}
    </>
  );
}
