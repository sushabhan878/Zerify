import React, { useState } from 'react';
import { Lock, Play, Rocket } from 'lucide-react-native';
import { useMutation } from '@tanstack/react-query';
import { useOnOpen } from '@/hooks/useSheetState';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import { CampaignService, type CampaignItem } from '@/services/campaign.service';
import { space } from '@/theme';
import { Button, Card, Checkbox, InfoRow, Notice, Row, SectionTitle, Sheet, Stack, Text, TextLink, useToast } from '@/ui';
import { formatCurrency } from '@/utils/currency';
import { plural } from '@/utils/text';
import { CheckoutSheet } from '../payments/CheckoutSheet';
import type { CheckoutRequest } from '../payments/useCheckout';
import { useBrandRefresh } from './brandData';

const TERMS = [
  'I agree to the Terms & Conditions, platform guidelines and dispute rules.',
  'I accept the Privacy Policy and the usage licence for approved content.',
  'I approve the deliverables, revision limits and publishing requirements.',
  'I understand that funds are reserved now and credited to creators after approval and verification.',
];

/** Reserves the fees of all confirmed creators and starts the work. Missing money is added through the checkout first. */
export function StartCampaignCard({ campaign, participants }: { campaign: CampaignItem; participants: any[] }) {
  const toast = useToast();
  const refresh = useBrandRefresh();
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState<number[]>([]);
  const [checkout, setCheckout] = useState<CheckoutRequest | null>(null);
  const quote = useApi(['brand', 'start-funding', campaign.id], () => CampaignService.getStartFunding(campaign.id), { enabled: open, staleTime: 0 });
  useOnOpen(open, () => setChecked([]));
  const joining = participants.filter((item) => item.status === 'CONFIRMED');
  const confirmed = joining.length;
  const start = useMutation({
    mutationFn: () => CampaignService.startCampaign(campaign.id),
    onSuccess: () => { toast.success('Campaign started. Creators can submit their work.'); setOpen(false); },
    onError: (error) => { toast.error(messageOf(error)); void quote.refetch(); },
    onSettled: () => refresh(),
  });
  if (!confirmed || !['OPEN', 'FILLING', 'PAUSED', 'ACTIVE'].includes(campaign.status)) return null;

  const data = quote.data;
  const amount = (value: number) => formatCurrency(value, data?.currency || 'INR', { showDecimals: true });
  const missing = data?.shortfallAmount ?? 0;
  // The quote covers what creators receive plus the service fee; worked out in paise.
  const creatorPaise = joining.reduce((sum, item) => sum + Math.round((Number(item.agreedAmount) || 0) * 100), 0);
  const feePaise = data ? Math.round(data.reservationAmount * 100) - creatorPaise : 0;
  const next = () => {
    if (!data) return;
    if (missing <= 0) return start.mutate();
    setOpen(false);
    // Lets this sheet close before the payment sheet opens.
    setTimeout(() => setCheckout({ campaignId: campaign.id, title: campaign.title, amount: Math.max(1, missing) }), 320);
  };
  return (
    <>
      <Card tone="purple">
        <SectionTitle icon={Rocket} title={`${plural(confirmed, 'creator')} ready to start`} subtitle="Reserve their fees so work can begin. You can keep hiring for the other places." />
        <Button icon={Play} title="Start campaign" onPress={() => setOpen(true)} />
      </Card>
      <Sheet open={open} onClose={() => setOpen(false)} locked={start.isPending} tall title="Start campaign" subtitle={campaign.title} footer={<Button flex size="lg" icon={Lock} title={missing > 0 ? `Add ${amount(missing)}` : 'Start campaign'} loading={start.isPending || quote.isFetching} disabled={!data?.participantCount || quote.isError || checked.length < TERMS.length} onPress={next} />}>
        {quote.isError ? <Notice tone="rose" action={<TextLink title="Try again" onPress={() => void quote.refetch()} />}>{messageOf(quote.error)}</Notice> : null}
        <Stack gap={space.sm}>
          <InfoRow label="Creators starting" value={data ? String(data.participantCount) : '…'} />
          <InfoRow label="Creator fees" value={amount(creatorPaise / 100)} />
          <InfoRow label="Service fee" value={data ? amount(Math.max(0, feePaise) / 100) : '…'} />
          <InfoRow label="Total to reserve" value={data ? amount(data.reservationAmount) : '…'} strong />
          <InfoRow label="Still to add" value={data ? amount(missing) : '…'} strong color={missing > 0 ? 'danger' : undefined} />
        </Stack>
        <Row justify="space-between"><Text size={14} weight="extrabold">Please confirm</Text><TextLink title={checked.length === TERMS.length ? 'Clear all' : 'Select all'} onPress={() => setChecked(checked.length === TERMS.length ? [] : TERMS.map((_, index) => index))} /></Row>
        {TERMS.map((term, index) => <Checkbox key={term} label={term} checked={checked.includes(index)} onChange={(on) => setChecked((current) => (on ? [...current, index] : current.filter((item) => item !== index)))} />)}
      </Sheet>
      <CheckoutSheet request={checkout} onClose={() => { setCheckout(null); setTimeout(() => setOpen(true), 320); }} onPaid={refresh} />
    </>
  );
}
