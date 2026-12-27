import React, { useState } from 'react';
import { Scale } from 'lucide-react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useOnOpen } from '@/hooks/useSheetState';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import { PaymentService } from '@/services/payment.service';
import { Button, Card, Counter, EmptyState, ErrorState, Input, Notice, Select, Sheet, SkeletonCards, Text, useToast } from '@/ui';
import { formatDate } from '@/utils/dates';
import { moneyStatus } from './money';

const REASONS = ['Payment not received', 'Wrong amount', 'Work not delivered as agreed', 'Work approved but not released', 'Other'];
const MIN_TEXT = 20;
export interface DisputablePayment { value: string; label: string; description?: string }

function DisputeSheet({ open, onClose, payments, brand }: { open: boolean; onClose: () => void; payments: DisputablePayment[]; brand: boolean }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({ payment: '', reason: '', text: '' });
  const [problem, setProblem] = useState('');
  useOnOpen(open, () => { setForm({ payment: payments.length === 1 ? payments[0].value : '', reason: '', text: '' }); setProblem(''); });
  const set = (patch: Partial<typeof form>) => { setProblem(''); setForm({ ...form, ...patch }); };
  const send = useMutation({
    mutationFn: () => PaymentService.raiseDispute(form.payment, { openedBy: brand ? 'COMPANY' : 'INFLUENCER', reason: form.reason, description: form.text.trim() }),
    onSuccess: () => { toast.success('Dispute opened. Our team will review it.'); onClose(); },
    onError: (error) => setProblem(messageOf(error)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['disputes'] }),
  });
  const submit = () => {
    const issue = !form.payment ? 'Choose a payment.' : !form.reason ? 'Choose a reason.' : form.text.trim().length < MIN_TEXT ? `Describe the problem in at least ${MIN_TEXT} characters.` : '';
    setProblem(issue);
    if (!issue) send.mutate();
  };
  return (
    <Sheet open={open} onClose={onClose} locked={send.isPending} title="Open a dispute" subtitle="Our team looks at both sides before deciding" footer={<Button flex size="lg" icon={Scale} title="Open dispute" loading={send.isPending} onPress={submit} />}>
      {problem ? <Notice tone="rose">{problem}</Notice> : null}
      <Select label="Payment" required options={payments} value={form.payment} placeholder="Choose a payment" onChange={(payment) => set({ payment })} />
      <Select label="Reason" required options={REASONS} value={form.reason} placeholder="Choose a reason" onChange={(reason) => set({ reason })} />
      <Input label="What happened?" required multiline maxLength={5000} right={<Counter value={form.text} max={5000} />} value={form.text} onChangeText={(text) => set({ text })} placeholder="Include dates, amounts and what you agreed" />
    </Sheet>
  );
}

export const useDisputes = () => useApi(['disputes'], PaymentService.disputes);

/** The person's real disputes, plus a way to open one when there is a payment it can be about. */
export function DisputeList({ payments, brand }: { payments: DisputablePayment[]; brand: boolean }) {
  const [open, setOpen] = useState(false);
  const query = useDisputes();
  if (query.isPending) return <SkeletonCards count={1} height={150} />;
  if (query.isError && !query.data) return <ErrorState message={messageOf(query.error)} onRetry={() => void query.refetch()} />;
  return (
    <>
      {query.data?.length ? query.data.map((dispute) => (
        <Card key={dispute.id} pill={moneyStatus(dispute.status)}>
          <Text size={15.5} weight="extrabold">{dispute.reason}</Text>
          {dispute.description ? <Text size={13} color="secondary" lines={4}>{dispute.description}</Text> : null}
          <Text size={12} color="muted">{`Opened ${formatDate(dispute.createdAt)}`}</Text>
        </Card>
      )) : <EmptyState icon={Scale} title="No disputes" message={payments.length ? 'If something is wrong with a payment, you can ask our team to review it.' : 'You can open a dispute once a campaign payment has been completed.'} />}
      {payments.length ? <Button variant="outline" icon={Scale} title="Open a dispute" onPress={() => setOpen(true)} /> : null}
      <DisputeSheet open={open} onClose={() => setOpen(false)} payments={payments} brand={brand} />
    </>
  );
}
