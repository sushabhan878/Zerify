import React, { useState } from 'react';
import { Send } from 'lucide-react-native';
import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useOnOpen, useShown } from '@/hooks/useSheetState';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import type { CreatorProfile } from '@/services/directory.service';
import { OfferService } from '@/services/offer.service';
import { Button, Counter, Input, Notice, Select, Sheet, TextLink, useToast } from '@/ui';
import { useBrandCampaigns, useBrandRefresh } from '../manage/brandData';
import { isLive } from '../manage/useCampaignActions';
import { nameOf } from './creator';

/** Sends an official offer for one of the brand's live campaigns. */
export function InviteSheet({ creator, onClose }: { creator: CreatorProfile | null; onClose: () => void }) {
  const toast = useToast();
  const refresh = useBrandRefresh();
  const shown = useShown(creator);
  const name = shown ? nameOf(shown) : '';
  const [picked, setPicked] = useState('');
  const [fee, setFee] = useState('');
  const [message, setMessage] = useState('');
  const [problem, setProblem] = useState('');
  useOnOpen(!!creator, () => { setPicked(''); setFee(creator?.minPricePerReel && (creator.currency || 'INR') === 'INR' ? String(Math.round(creator.minPricePerReel)) : ''); setMessage(''); setProblem(''); });
  const query = useBrandCampaigns();
  const invited = useApi(['brand', 'invited', shown?.id ?? ''], () => OfferService.getInvitedCampaignIds(shown!.id), { enabled: !!creator, staleTime: 0 });
  const live = (query.data ?? []).filter(isLive);
  const options = live.map((campaign) => ({ value: campaign.id, label: campaign.title, description: invited.data?.includes(campaign.id) ? 'Already invited' : undefined, disabled: invited.data?.includes(campaign.id) }));

  const send = useMutation({
    mutationFn: (profileId: string) => OfferService.inviteCreatorToCampaign(picked, { influencerProfileId: profileId, compensationAmount: Number(fee), compensationCurrency: 'INR', customNotes: message.trim() || undefined }),
    onSuccess: () => { toast.success(`Invitation sent to ${name}`); onClose(); },
    onError: (error) => setProblem(messageOf(error)),
    onSettled: () => refresh(),
  });
  const submit = () => {
    if (!creator) return;
    if (!picked) return setProblem('Choose a campaign.');
    if (!(Number(fee) >= 1)) return setProblem('Enter the fee you want to offer.');
    setProblem('');
    send.mutate(creator.id);
  };
  const none = !!query.data && !live.length;
  return (
    <Sheet open={!!creator} onClose={onClose} locked={send.isPending} title={`Invite ${name}`} subtitle="Send an official offer for a campaign" footer={none ? <Button flex size="lg" title="Go to my campaigns" onPress={() => { onClose(); router.navigate('/campaigns'); }} /> : <Button flex size="lg" icon={Send} title="Send invitation" loading={send.isPending} disabled={!query.data} onPress={submit} />}>
      {problem ? <Notice tone="rose">{problem}</Notice> : null}
      {query.isError && !query.data ? <Notice tone="rose" action={<TextLink title="Try again" onPress={() => void query.refetch()} />}>{messageOf(query.error)}</Notice> : null}
      {none ? <Notice tone="amber" title="No live campaign">Publish a campaign first, then invite creators to it.</Notice> : (
        <>
          <Select label="Campaign" required options={options} value={picked} placeholder={query.data ? 'Choose a campaign' : 'Loading campaigns…'} disabled={!query.data} onChange={(value) => { setProblem(''); setPicked(value); }} />
          <Input label="Fee you offer (INR)" required prefix="₹" keyboardType="number-pad" value={fee} onChangeText={(value) => { setProblem(''); setFee(value.replace(/[^\d]/g, '').slice(0, 9)); }} placeholder="e.g. 25000" />
          <Input label="Message" multiline maxLength={1000} right={<Counter value={message} max={1000} />} value={message} onChangeText={setMessage} placeholder={`Tell ${name.split(' ')[0]} why you would like to work together`} />
        </>
      )}
    </Sheet>
  );
}
