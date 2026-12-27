import { useMutation } from '@tanstack/react-query';
import { useCurrency } from '@/contexts/CurrencyContext';
import { messageOf } from '@/services/api';
import { ApplicationService, type CampaignApplicationItem } from '@/services/application.service';
import { OfferService, type CampaignOfferItem } from '@/services/offer.service';
import { useConfirm, useToast } from '@/ui';
import { applicantOf, pitchState } from './applicant';
import { useBrandRefresh } from './brandData';

type Action = 'accept' | 'reject' | 'shortlist';
const DONE = { accept: 'Done. The creator has been told.', reject: 'Declined', shortlist: 'Added to your shortlist' };

/** The brand's quick answers to a pitch. */
export function usePitchActions() {
  const toast = useToast();
  const confirm = useConfirm();
  const { money } = useCurrency();
  const refresh = useBrandRefresh();
  const run = useMutation({
    mutationFn: async ({ action, application, offer }: { action: Action; application: CampaignApplicationItem; offer?: CampaignOfferItem }): Promise<unknown> => {
      if (action === 'shortlist') return ApplicationService.shortlistApplication(application.id);
      if (action === 'reject') return offer ? OfferService.declineOffer(offer.id) : ApplicationService.rejectApplication(application.id);
      if (offer) return OfferService.acceptOffer(offer.id, offer.updatedAt);
      return OfferService.sendOffer(application.id, { compensationAmount: Number(application.proposedAmount), compensationCurrency: application.proposedCurrency || 'INR', customNotes: 'Pitch accepted at proposed quote.' });
    },
    onSuccess: (_, { action }) => toast.success(DONE[action]),
    onError: (error) => toast.error(messageOf(error)),
    onSettled: () => refresh(),
  });

  return {
    pending: run.isPending ? { id: run.variables.application.id, action: run.variables.action } : null,
    shortlist: (application: CampaignApplicationItem) => { if (!run.isPending) run.mutate({ action: 'shortlist', application }); },
    async reject(application: CampaignApplicationItem, offers?: CampaignOfferItem[]) {
      const { countered, offer } = pitchState(application, offers);
      const { name } = applicantOf(application);
      const ok = await confirm({ title: countered ? 'Decline this counter offer?' : 'Decline this pitch?', message: countered ? `${name} will be told that you did not accept the new fee.` : `${name} will be told that they were not selected for this campaign.`, confirmLabel: 'Decline', danger: true });
      if (ok && !run.isPending) run.mutate({ action: 'reject', application, offer: countered ? offer : undefined });
    },
    async accept(application: CampaignApplicationItem, offers?: CampaignOfferItem[]) {
      const { countered, counter, offer } = pitchState(application, offers);
      const { name } = applicantOf(application);
      const fee = countered && counter ? money(counter.amount, counter.currency) : money(application.proposedAmount, application.proposedCurrency);
      const ok = await confirm({ title: `Accept ${fee}?`, message: countered ? `You agree to pay ${name} ${fee}. They join the campaign right away.` : `${name} gets an official offer at their quoted fee and joins the campaign when they accept it.`, confirmLabel: countered ? 'Accept' : 'Send offer' });
      if (ok && !run.isPending) run.mutate({ action: 'accept', application, offer: countered ? offer : undefined });
    },
  };
}
