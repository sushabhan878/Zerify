import React, { useState } from 'react';
import { Link2, Send, WandSparkles } from 'lucide-react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useOnOpen, useShown } from '@/hooks/useSheetState';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import { ApplicationService } from '@/services/application.service';
import type { CampaignItem } from '@/services/campaign.service';
import { SocialService } from '@/services/social.service';
import { Button, Counter, Input, Notice, Select, Sheet, TextLink, platformName, useToast } from '@/ui';
import { getCurrencySymbol } from '@/utils/currency';
import { normalizeWebsite } from '@/utils/text';
import { closedReason, compensationText } from '../campaigns/campaign';

const MAX = 300;
const EMPTY = { accountId: '', fee: '', pitch: '', concept: '', link: '' };

/** A fill-in-the-blanks outline, not a finished pitch: it makes no claims on the creator's behalf. */
const template = (campaign: CampaignItem) => ({
  pitch: `Hi ${campaign.brandProfile?.companyName || 'team'}, I'd like to create a ${campaign.deliverables?.[0]?.type || 'post'} for ${campaign.title}. My audience is […] and similar content of mine got […].`,
  concept: 'Hook: […]. Story: how I use the product in […]. Close with the call to action from your brief.',
});

export function ApplySheet({ campaign, onClose }: { campaign: CampaignItem | null; onClose: () => void }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { currency, money } = useCurrency();
  const [form, setForm] = useState(EMPTY);
  const [problem, setProblem] = useState('');
  const accounts = useApi(['social-accounts'], SocialService.accounts, { enabled: !!campaign });
  const connected = (accounts.data ?? []).filter((account) => account.status === 'CONNECTED');
  const set = (patch: Partial<typeof EMPTY>) => { setProblem(''); setForm((current) => ({ ...current, ...patch })); };
  const current = useShown(campaign);
  useOnOpen(!!campaign, () => { setForm(EMPTY); setProblem(''); });
  const only = connected.length === 1 ? connected[0].id : '';
  const accountId = form.accountId || only;

  const apply = useMutation({
    mutationFn: ({ id, portfolio }: { id: string; portfolio: string[] }) =>
      ApplicationService.applyToCampaign(id, { socialAccountId: accountId, proposedAmount: Number(form.fee), proposedCurrency: currency, applicationMessage: form.pitch.trim(), contentIdea: form.concept.trim() || form.pitch.trim(), portfolioUrls: portfolio }),
    onSuccess: () => {
      toast.success(`Application sent to ${current?.brandProfile?.companyName || 'the brand'}`);
      for (const key of ['my-applications', 'discover', 'campaign', 'conversations']) void queryClient.invalidateQueries({ queryKey: [key] });
      onClose();
    },
    onError: (error) => setProblem(messageOf(error)),
  });

  const submit = () => {
    if (!campaign) return;
    const link = form.link.trim() ? normalizeWebsite(form.link) : '';
    if (!accountId) return setProblem('Choose which connected account to apply with.');
    if (form.fee === '' || !Number.isFinite(Number(form.fee))) return setProblem('Enter your proposed fee. Use 0 for a product-only collaboration.');
    if (!form.pitch.trim()) return setProblem('Write a short pitch for the brand.');
    if (/\[…\]/.test(form.pitch + form.concept)) return setProblem('Replace each […] in the template with your own details.');
    if (link === null) return setProblem('Enter a valid link to your past work.');
    apply.mutate({ id: campaign.id, portfolio: link ? [link] : [] });
  };
  const closed = current ? closedReason(current) : undefined;

  return (
    <Sheet
      open={!!campaign}
      onClose={onClose}
      locked={apply.isPending}
      title="Apply to campaign"
      subtitle={current ? `Pitch to ${current.brandProfile?.companyName || 'the brand'} · ${current.title}` : undefined}
      footer={<Button flex size="lg" title={closed ? 'Applications closed' : 'Submit application'} icon={Send} loading={apply.isPending} disabled={!!closed || (accounts.isSuccess && !connected.length)} onPress={submit} />}
    >
      {closed ? <Notice tone="amber">{closed}</Notice> : problem ? <Notice tone="rose">{problem}</Notice> : null}
      {accounts.isError ? <Notice tone="rose" action={<TextLink title="Try again" onPress={() => void accounts.refetch()} />}>Your connected accounts could not be loaded.</Notice>
        : accounts.isSuccess && !connected.length ? (
          <Notice tone="amber" title="Connect a social account first" action={<TextLink title="Go to social accounts" onPress={() => { onClose(); router.navigate({ pathname: '/settings', params: { tab: 'social' } }); }} />}>Brands need to see the account you will post from.</Notice>
        ) : (
          <Select label="Apply with" required value={accountId} onChange={(id) => set({ accountId: id })} placeholder={accounts.isPending ? 'Loading your accounts…' : 'Choose a connected account'} disabled={accounts.isPending} options={connected.map((account) => ({ value: account.id, label: account.handle || account.username || 'Connected account', description: platformName(account.platform) }))} />
        )}
      <Input label={`Your proposed fee (${currency})`} required prefix={getCurrencySymbol(currency)} value={form.fee} onChangeText={(fee) => set({ fee: fee.replace(/[^\d]/g, '') })} keyboardType="number-pad" placeholder="e.g. 15000" hint={current ? `Brand's guide: ${compensationText(current, money)}` : undefined} />
      <Input label="Application pitch" required multiline maxLength={MAX} right={<Counter value={form.pitch} max={MAX} />} value={form.pitch} onChangeText={(pitch) => set({ pitch })} placeholder="Why are you a great fit for this campaign?" />
      <Input label="Content concept" multiline maxLength={MAX} right={<Counter value={form.concept} max={MAX} />} value={form.concept} onChangeText={(concept) => set({ concept })} placeholder="Format, hook and storytelling idea" />
      <Button size="sm" variant="soft" icon={WandSparkles} title="Use a starter template" disabled={!current || !!(form.pitch || form.concept)} onPress={() => { if (current) set(template(current)); }} />
      <Input label="Past work link (optional)" icon={Link2} value={form.link} onChangeText={(link) => set({ link })} placeholder="https://instagram.com/reel/…" keyboardType="url" autoCapitalize="none" autoCorrect={false} />
    </Sheet>
  );
}
