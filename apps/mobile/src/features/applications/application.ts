import type { CampaignApplicationItem } from '@/services/application.service';
import type { CampaignOfferItem } from '@/services/offer.service';
import type { ToneName } from '@/theme';
import { counterOf } from '../offers/offer';

export type ApplicationTab = 'ALL' | 'COUNTER' | 'OFFERS' | 'SHORTLISTED' | 'REVIEW' | 'CLOSED';

export const latestOffer = (application: CampaignApplicationItem) => application.offers?.[0] as CampaignOfferItem | undefined;

/** One group per application, so the tab counts always add up to the total. */
export function groupOf(application: CampaignApplicationItem): Exclude<ApplicationTab, 'ALL'> {
  const offer = latestOffer(application);
  if (offer?.status === 'PENDING' && counterOf(offer)) return 'COUNTER';
  if (application.status === 'OFFER_SENT' || application.status === 'OFFER_ACCEPTED') return 'OFFERS';
  if (application.status === 'SHORTLISTED') return 'SHORTLISTED';
  return application.status === 'APPLIED' || application.status === 'UNDER_REVIEW' ? 'REVIEW' : 'CLOSED';
}

const STATUS: Record<CampaignApplicationItem['status'], { label: string; tone: ToneName }> = {
  APPLIED: { label: 'Applied', tone: 'blue' },
  UNDER_REVIEW: { label: 'Under review', tone: 'amber' },
  SHORTLISTED: { label: 'Shortlisted', tone: 'purple' },
  REJECTED: { label: 'Not selected', tone: 'rose' },
  WITHDRAWN: { label: 'Withdrawn', tone: 'slate' },
  EXPIRED: { label: 'Expired', tone: 'slate' },
  OFFER_SENT: { label: 'Offer sent', tone: 'pink' },
  OFFER_ACCEPTED: { label: 'Offer accepted', tone: 'emerald' },
  OFFER_DECLINED: { label: 'Offer declined', tone: 'rose' },
  OFFER_EXPIRED: { label: 'Offer expired', tone: 'slate' },
};
export const applicationStatus = (status: string) => STATUS[status as CampaignApplicationItem['status']] ?? { label: status, tone: 'slate' as ToneName };

/** Once an offer is waiting, the creator answers the offer instead of withdrawing the application. */
export const canWithdraw = (application: CampaignApplicationItem) => ['APPLIED', 'UNDER_REVIEW', 'SHORTLISTED'].includes(application.status) && latestOffer(application)?.status !== 'PENDING';
