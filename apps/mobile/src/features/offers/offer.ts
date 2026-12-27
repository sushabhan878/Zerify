import type { CampaignOfferItem } from '@/services/offer.service';
import type { ToneName } from '@/theme';
import { daysUntil } from '@/utils/dates';

export type OfferTab = 'PENDING' | 'ACCEPTED' | 'CLOSED' | 'ALL';
const CLOSED = ['CANCELLED', 'DECLINED', 'OFFER_EXPIRED'];

export const inTab = (offer: CampaignOfferItem, tab: OfferTab) =>
  tab === 'ALL' || (tab === 'CLOSED' ? CLOSED.includes(offer.status) : offer.status === tab);

/** Who proposed the terms now on the table, once the original offer was countered. */
export function counterOf(offer?: Pick<CampaignOfferItem, 'termsSnapshot' | 'compensationCurrency'> | null) {
  const terms = offer?.termsSnapshot;
  if (!terms?.isCounterOffer || !terms.counterBy) return null;
  return {
    by: terms.counterBy as 'BRAND' | 'INFLUENCER',
    amount: Number(terms.counterRate) || 0,
    currency: (terms.counterCurrency || offer?.compensationCurrency || 'INR') as string,
    original: terms.originalRate === undefined ? null : Number(terms.originalRate),
    notes: (terms.counterNotes || '') as string,
  };
}

export function offerStatus(offer: CampaignOfferItem): { label: string; tone: ToneName } {
  if (offer.status === 'ACCEPTED') return { label: 'Accepted', tone: 'emerald' };
  if (offer.status === 'DECLINED') return { label: 'Declined', tone: 'rose' };
  if (offer.status === 'CANCELLED') return { label: 'Cancelled', tone: 'slate' };
  if (offer.status === 'OFFER_EXPIRED' || isExpired(offer)) return { label: 'Expired', tone: 'slate' };
  const counter = counterOf(offer);
  if (counter?.by === 'INFLUENCER') return { label: 'Counter sent', tone: 'blue' };
  return counter ? { label: 'Brand countered', tone: 'amber' } : { label: 'Awaiting reply', tone: 'purple' };
}

/** The server compares the exact time, so this does too. */
export const isExpired = (offer: Pick<CampaignOfferItem, 'responseDeadline'>, now = Date.now()) =>
  !!offer.responseDeadline && new Date(offer.responseDeadline).getTime() < now;

export function replyBy(offer: CampaignOfferItem): string {
  const days = daysUntil(offer.responseDeadline);
  if (days === null) return 'No reply deadline';
  if (isExpired(offer)) return 'Reply deadline passed';
  return days === 0 ? 'Reply today' : days === 1 ? 'Reply by tomorrow' : `${days} days to reply`;
}
