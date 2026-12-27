import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useMessaging } from '@/contexts/MessagingContext';
import { CampaignService } from '@/services/campaign.service';
import { OfferService } from '@/services/offer.service';
import type { BadgeKey } from './nav';

const FINISHED = ['PARTICIPANT_COMPLETED', 'PARTICIPANT_CANCELLED', 'COMPLETED', 'CANCELLED'];

export function useNavBadges(): Record<BadgeKey, number> {
  const { isBrand } = useAuth();
  const { totalUnread } = useMessaging();
  const offers = useQuery({ queryKey: ['my-offers'], queryFn: OfferService.getMyOffers, enabled: !isBrand });
  const deals = useQuery({ queryKey: ['brand-deals'], queryFn: CampaignService.getBrandDeals, enabled: isBrand });
  return {
    messages: totalUnread,
    offers: offers.data?.filter((offer) => offer.status === 'PENDING').length ?? 0,
    deals: deals.data?.filter((deal) => !FINISHED.includes(deal.status)).length ?? 0,
  };
}
