import type { CampaignApplicationItem } from '@/services/application.service';
import type { CampaignOfferItem } from '@/services/offer.service';
import { applicationStatus, latestOffer } from '../applications/application';
import { counterOf } from '../offers/offer';

/** The creator behind an application, using only what they or their platforms reported. */
export function applicantOf(application: CampaignApplicationItem) {
  const profile = application.influencerProfile ?? {};
  const snapshot = application.profileSnapshot as (NonNullable<CampaignApplicationItem['profileSnapshot']> & { avatarUrl?: string }) | undefined;
  const handle = String(profile.handle || snapshot?.username || '').replace(/^@+/, '');
  return {
    profileId: application.influencerProfileId,
    userId: (profile.userId || profile.user?.id) as string | undefined,
    name: (profile.user?.name || snapshot?.displayName || handle || 'Creator') as string,
    handle: handle && `@${handle}`,
    avatarUrl: (profile.avatarUrl || snapshot?.avatarUrl) as string | undefined,
    niches: (profile.niches?.length ? profile.niches : snapshot?.categories ?? []) as string[],
    platform: application.socialAccount?.platform || snapshot?.platform,
    followers: Number(application.socialAccount?.followerCount ?? snapshot?.followersCount ?? profile.totalFollowers) || 0,
    engagement: Number(application.socialAccount?.engagementRate ?? snapshot?.engagementRate ?? profile.avgEngagementRate) || 0,
    location: (typeof profile.location === 'string' ? profile.location : '') as string,
  };
}

const INVITE_MESSAGES = ['Official brand collaboration invite', 'Direct brand invitation'];
/** Invitations the brand sent also create an application; those are not pitches. */
export const isInvite = (application: CampaignApplicationItem) =>
  application.reviewNotes === 'DIRECT_INVITE' || INVITE_MESSAGES.includes(application.applicationMessage || '');

export const pendingOffer = (application: CampaignApplicationItem, offers: CampaignOfferItem[] = []) => {
  const offer = offers.find((item) => item.applicationId === application.id && item.status === 'PENDING') ?? latestOffer(application);
  return offer?.status === 'PENDING' ? offer : undefined;
};

export type PitchTab = 'ALL' | 'NEW' | 'SHORTLISTED' | 'OFFERS' | 'CLOSED';
export const PITCH_TABS: { value: PitchTab; label: string }[] = [{ value: 'ALL', label: 'All' }, { value: 'NEW', label: 'To review' }, { value: 'SHORTLISTED', label: 'Shortlisted' }, { value: 'OFFERS', label: 'Offers' }, { value: 'CLOSED', label: 'Closed' }];

/** What the brand can do with a pitch right now. */
export function pitchState(application: CampaignApplicationItem, offers?: CampaignOfferItem[]) {
  const offer = pendingOffer(application, offers);
  const counter = counterOf(offer);
  const countered = counter?.by === 'INFLUENCER';
  const open = ['APPLIED', 'UNDER_REVIEW'].includes(application.status);
  const tab: Exclude<PitchTab, 'ALL'> = countered || (open && !offer) ? 'NEW' : application.status === 'SHORTLISTED' && !offer ? 'SHORTLISTED' : offer || ['OFFER_SENT', 'OFFER_ACCEPTED'].includes(application.status) ? 'OFFERS' : 'CLOSED';
  return {
    offer, counter, countered, tab,
    canDecide: countered || (!offer && (open || application.status === 'SHORTLISTED')),
    canShortlist: open && !offer,
    pill: countered ? { label: 'Creator countered', tone: 'amber' as const } : application.status === 'APPLIED' ? { label: 'New pitch', tone: 'purple' as const } : applicationStatus(application.status),
  };
}
