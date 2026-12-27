import type { AccountSnapshot, SocialAccount } from '@/services/social.service';

const DAY_MS = 86_400_000;
const latest = (account: SocialAccount) => [...(account.performance ?? [])].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))[0];

type Metric = 'reach' | 'views' | 'likes' | 'comments' | 'shares' | 'saves';

/** Adds up what the platforms reported. Null when none of them reported it: a missing number is not zero. */
export function measured(accounts: SocialAccount[], metric: Metric): number | null {
  const values = accounts.map((account) => latest(account)?.[metric]).filter((value): value is number => typeof value === 'number');
  return values.length ? values.reduce((sum, value) => sum + value, 0) : null;
}

/** Plain average over the accounts that have an engagement rate. */
export function averageEngagement(accounts: SocialAccount[]): number | null {
  const rates = accounts.map((account) => account.engagementRate).filter((rate) => rate > 0);
  return rates.length ? rates.reduce((sum, rate) => sum + rate, 0) / rates.length : null;
}

export interface Point { time: number; value: number }

/** Follower counts stored for one account, one per day, oldest first. */
export function followerHistory(snapshots: AccountSnapshot[] = [], days: number, now = Date.now()): Point[] {
  const byDay = new Map<string, Point>();
  for (const { recordedAt, followerCount } of [...snapshots].sort((a, b) => a.recordedAt.localeCompare(b.recordedAt))) {
    const time = new Date(recordedAt).getTime();
    if (typeof followerCount === 'number' && followerCount > 0 && time >= now - days * DAY_MS) byDay.set(recordedAt.slice(0, 10), { time, value: followerCount });
  }
  return [...byDay.values()];
}

export interface Slice { label: string; percent: number }

export function audience(accounts: SocialAccount[], kind: 'gender' | 'age' | 'country' | 'city', limit = 6): Slice[] {
  // Percentages from different accounts cannot be added together, so the largest account with data is used.
  for (const account of [...accounts].sort((a, b) => b.followerCount - a.followerCount)) {
    const slices: Slice[] =
      kind === 'gender' ? (account.audienceGenders ?? []).map((item) => ({ label: item.label || item.gender, percent: item.percentage ?? 0 }))
        : kind === 'age' ? (account.audienceAgeGroups ?? []).map((item) => ({ label: item.ageRange, percent: item.percentage ?? 0 }))
          : kind === 'country' ? (account.audienceCountries ?? []).map((item) => ({ label: item.countryName || item.countryCode, percent: item.percentage ?? 0 }))
            : (account.audienceCities ?? []).map((item) => ({ label: item.cityName, percent: item.percentage ?? 0 }));
    const known = slices.filter((slice) => slice.percent > 0);
    if (!known.length) continue;
    return kind === 'age' ? known.sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true })) : known.sort((a, b) => b.percent - a.percent).slice(0, limit);
  }
  return [];
}
