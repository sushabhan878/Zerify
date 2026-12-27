import React, { useState } from 'react';
import { Send } from 'lucide-react-native';
import { useMutation } from '@tanstack/react-query';
import { useOnOpen, useShown } from '@/hooks/useSheetState';
import { messageOf } from '@/services/api';
import type { CampaignApplicationItem } from '@/services/application.service';
import { OfferService } from '@/services/offer.service';
import { Button, Counter, DateField, InfoRow, Input, Notice, Sheet, useToast } from '@/ui';
import { formatCurrency, getCurrencySymbol } from '@/utils/currency';
import { toDateKey } from '@/utils/dates';
import { applicantOf } from './applicant';
import { useBrandRefresh } from './brandData';

const EMPTY = { amount: '', start: '', end: '', reply: '', notes: '' };

export function offerProblem(form: typeof EMPTY): string {
  if (!(Number(form.amount) >= 1)) return 'Enter the fee you want to offer.';
  if (form.start && form.end && form.end < form.start) return 'The content due date cannot be before the start date.';
  if (form.reply && form.start && form.reply > form.start) return 'The reply deadline must be before the start date.';
  return '';
}

/** Sends an offer with the brand's own terms. The fee stays in the currency the creator quoted. */
export function SendOfferSheet({ application, onClose }: { application: CampaignApplicationItem | null; onClose: () => void }) {
  const toast = useToast();
  const refresh = useBrandRefresh();
  const [form, setForm] = useState(EMPTY);
  const [problem, setProblem] = useState('');
  const item = useShown(application);
  useOnOpen(!!application, () => { setForm({ ...EMPTY, amount: Number(application?.proposedAmount) > 0 ? String(Math.round(Number(application?.proposedAmount))) : '' }); setProblem(''); });
  const currency = item?.proposedCurrency || 'INR';
  const name = item ? applicantOf(item).name : '';
  const set = (patch: Partial<typeof EMPTY>) => { setProblem(''); setForm((current) => ({ ...current, ...patch })); };
  const date = (value: string) => (value ? new Date(`${value}T00:00:00`).toISOString() : undefined);

  const send = useMutation({
    mutationFn: (id: string) => OfferService.sendOffer(id, { compensationAmount: Number(form.amount), compensationCurrency: currency, startDate: date(form.start), endDate: date(form.end), responseDeadline: date(form.reply), customNotes: form.notes.trim() || undefined }),
    onSuccess: () => { toast.success(`Offer sent to ${name}`); onClose(); },
    onError: (error) => setProblem(messageOf(error)),
    onSettled: () => refresh(),
  });
  const submit = () => {
    const issue = offerProblem(form);
    setProblem(issue);
    if (!issue && application) send.mutate(application.id);
  };
  const today = toDateKey(new Date());
  return (
    <Sheet open={!!application} onClose={onClose} locked={send.isPending} tall title="Send an offer" subtitle={name ? `To ${name}` : undefined} footer={<Button flex size="lg" icon={Send} title="Send offer" loading={send.isPending} onPress={submit} />}>
      {problem ? <Notice tone="rose">{problem}</Notice> : null}
      {Number(item?.proposedAmount) > 0 ? <InfoRow label="Creator’s quote" value={formatCurrency(Number(item?.proposedAmount), currency)} strong /> : null}
      <Input label={`Fee you offer (${currency})`} required prefix={getCurrencySymbol(currency)} value={form.amount} onChangeText={(value) => set({ amount: value.replace(/[^\d]/g, '').slice(0, 9) })} keyboardType="number-pad" placeholder="e.g. 25000" />
      <DateField label="Start date" value={form.start} min={today} onChange={(start) => set({ start })} />
      <DateField label="Content due date" value={form.end} min={form.start || today} onChange={(end) => set({ end })} />
      <DateField label="Reply by" value={form.reply} min={today} max={form.start || undefined} onChange={(reply) => set({ reply })} />
      <Input label="Message" multiline maxLength={1000} right={<Counter value={form.notes} max={1000} />} value={form.notes} onChangeText={(notes) => set({ notes })} placeholder="Say what you liked and add any extra terms" />
      <Notice tone="blue">When the creator accepts, they join the campaign on these terms.</Notice>
    </Sheet>
  );
}
