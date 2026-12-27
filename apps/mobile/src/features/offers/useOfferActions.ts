import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCurrency } from '@/contexts/CurrencyContext';
import { messageOf } from '@/services/api';
import { OfferService, type CampaignOfferItem } from '@/services/offer.service';
import { useConfirm, useToast } from '@/ui';

const AFFECTED = ['my-offers', 'my-applications', 'my-collaborations', 'conversations', 'campaign'];
type Action = 'accept' | 'decline' | 'withdrawCounter';
type OfferRef = Pick<CampaignOfferItem, 'id' | 'updatedAt' | 'compensationAmount' | 'compensationCurrency'>;

/** Creator replies to an offer. Money terms are re-read from the server after each one. */
export function useOfferActions(onDone?: () => void) {
  const toast = useToast();
  const confirm = useConfirm();
  const { money } = useCurrency();
  const queryClient = useQueryClient();
  const refresh = () => Promise.all(AFFECTED.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));

  const run = useMutation({
    mutationFn: async ({ action, offer }: { action: Action; offer: OfferRef }): Promise<any> => {
      if (action === 'accept') return OfferService.acceptOffer(offer.id, offer.updatedAt);
      return action === 'decline' ? OfferService.declineOffer(offer.id) : OfferService.cancelCounterOffer(offer.id);
    },
    onSuccess: (result, { action }) => {
      toast.success({ accept: 'Offer accepted. Your workspace is ready.', decline: 'Offer declined', withdrawCounter: 'Counter offer withdrawn. The original terms are back.' }[action]);
      onDone?.();
      if (action === 'accept' && result?.conversationId) router.push(`/chat/${result.conversationId}`);
    },
    onError: (error) => toast.error(messageOf(error)),
    onSettled: () => refresh(),
  });

  const ask = async (action: Action, offer: OfferRef, options: Parameters<typeof confirm>[0]) => {
    if (!run.isPending && (await confirm(options))) run.mutate({ action, offer });
  };
  return {
    refresh,
    pending: run.isPending ? { id: run.variables.offer.id, action: run.variables.action } : null,
    accept: (offer: OfferRef, title: string) => ask('accept', offer, { title: 'Accept this offer?', message: `You agree to create content for “${title}” for ${money(offer.compensationAmount, offer.compensationCurrency)}. A shared workspace and chat will open.`, confirmLabel: 'Accept offer' }),
    decline: (offer: OfferRef, title: string) => ask('decline', offer, { title: 'Decline this offer?', message: `The brand will be told that you declined “${title}”. This cannot be undone.`, confirmLabel: 'Decline', danger: true }),
    withdrawCounter: (offer: OfferRef) => ask('withdrawCounter', offer, { title: 'Withdraw your counter offer?', message: 'The brand’s original terms will be restored and you can accept or decline them.', confirmLabel: 'Withdraw' }),
  };
}
