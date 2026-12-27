import { useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/lib/query';
import { ApplicationService } from '@/services/application.service';
import { CampaignService } from '@/services/campaign.service';
import { DeliverableService } from '@/services/deliverable.service';
import { OfferService } from '@/services/offer.service';

export const useBrandCampaigns = () => useApi(['brand', 'campaigns'], CampaignService.getBrandCampaigns);
export const useBrandApplications = () => useApi(['brand', 'applications'], () => ApplicationService.getBrandApplications());
export const useBrandDeals = () => useApi(['brand-deals'], CampaignService.getBrandDeals);

/** Everything the management screen of one campaign shows. */
export function useManagedCampaign(id: string) {
  const campaign = useApi(['brand', 'campaign', id], () => CampaignService.getCampaignDetails(id));
  const applications = useApi(['brand', 'campaign-applications', id], () => ApplicationService.getCampaignApplications(id));
  const offers = useApi(['brand', 'campaign-offers', id], () => OfferService.getCampaignOffers(id));
  const participants = useApi(['brand', 'campaign-participants', id], () => DeliverableService.getCampaignParticipants(id));
  return { campaign, applications, offers, participants };
}

/** A decision about one creator shows up on many brand screens, so all of them are refreshed together. */
export function useBrandRefresh() {
  const queryClient = useQueryClient();
  return () => Promise.all([['brand'], ['brand-deals'], ['conversations'], ['campaign']].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
}
