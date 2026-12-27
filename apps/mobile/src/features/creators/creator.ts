import type { CreatorProfile } from '@/services/directory.service';

export const accountsOf = (creator: CreatorProfile): any[] => (creator.user?.socialAccounts ?? []).filter((account) => account.status !== 'DISCONNECTED');
/** Followers across connected accounts, or the profile total when no account is connected. Zero means unknown. */
export const followersOf = (creator: CreatorProfile) => accountsOf(creator).reduce((sum, account) => sum + (Number(account.followerCount) || 0), 0) || creator.totalFollowers || 0;
export function engagementOf(creator: CreatorProfile) {
  const rates = accountsOf(creator).map((account) => Number(account.engagementRate) || 0).filter((rate) => rate > 0);
  return rates.length ? rates.reduce((sum, rate) => sum + rate, 0) / rates.length : creator.avgEngagementRate || 0;
}
export const platformsOf = (creator: CreatorProfile): string[] => [...new Set(accountsOf(creator).map((account) => String(account.platform)))];
export const nameOf = (creator: CreatorProfile) => creator.user?.name || creator.handle?.replace(/^@/, '') || 'Creator';

export const TIERS = [
  { value: 'NANO', label: 'Nano (under 10K)', min: 0, max: 10_000 },
  { value: 'MICRO', label: 'Micro (10K–100K)', min: 10_000, max: 100_000 },
  { value: 'MID', label: 'Mid (100K–500K)', min: 100_000, max: 500_000 },
  { value: 'MACRO', label: 'Macro (500K–1M)', min: 500_000, max: 1_000_000 },
  { value: 'MEGA', label: 'Mega (1M+)', min: 1_000_000, max: Infinity },
];
export const NO_FILTERS = { category: '', platform: '', tier: '', format: '', location: '', engagement: 0, maxRate: '', verified: false };
export type CreatorFilters = typeof NO_FILTERS;
export type CreatorSort = 'followers' | 'engagement' | 'rateLow' | 'rateHigh' | 'name';
export const SORTS: { value: CreatorSort; label: string }[] = [{ value: 'followers', label: 'Most followers' }, { value: 'engagement', label: 'Highest engagement' }, { value: 'rateLow', label: 'Lowest rate' }, { value: 'rateHigh', label: 'Highest rate' }, { value: 'name', label: 'Name' }];

export const countFilters = (filters: CreatorFilters) => Object.values(filters).filter(Boolean).length;

/** `rateOf` turns a creator's price into the currency on screen. Creators without a price never match a price limit. */
export function findCreators(creators: CreatorProfile[], search: string, filters: CreatorFilters, sort: CreatorSort, rateOf: (creator: CreatorProfile) => number): CreatorProfile[] {
  const term = search.trim().toLowerCase();
  const tier = TIERS.find((item) => item.value === filters.tier);
  const matches = creators.filter((creator) => {
    const followers = followersOf(creator);
    const rate = rateOf(creator);
    return (!term || [nameOf(creator), creator.handle, creator.bio, creator.location, ...(creator.niches ?? []), ...(creator.collaborationTypes ?? [])].join(' ').toLowerCase().includes(term))
      && (!filters.category || creator.niches?.includes(filters.category))
      && (!filters.platform || platformsOf(creator).includes(filters.platform))
      && (!filters.format || creator.collaborationTypes?.includes(filters.format))
      && (!filters.location || creator.location === filters.location)
      && (!tier || (followers > 0 && followers >= tier.min && followers < tier.max))
      && engagementOf(creator) >= filters.engagement
      && (!filters.maxRate || (rate > 0 && rate <= Number(filters.maxRate)))
      && (!filters.verified || accountsOf(creator).some((account) => account.isVerified));
  });
  const last = (rate: number) => rate || Infinity;
  const order: Record<CreatorSort, (a: CreatorProfile, b: CreatorProfile) => number> = {
    followers: (a, b) => followersOf(b) - followersOf(a),
    engagement: (a, b) => engagementOf(b) - engagementOf(a),
    rateLow: (a, b) => (last(rateOf(a)) === last(rateOf(b)) ? 0 : last(rateOf(a)) - last(rateOf(b))),
    rateHigh: (a, b) => rateOf(b) - rateOf(a),
    name: (a, b) => nameOf(a).localeCompare(nameOf(b)),
  };
  return matches.sort(order[sort]);
}
