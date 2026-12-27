import type { CreatorProfile } from '@/services/directory.service';
import { NO_FILTERS as NO_CREATOR_FILTERS, findCreators } from './creators/creator';
import { NO_FILTERS, activeFilterCount, discoverParams } from './discover/query';
import { cleanGstin, gstState, isGstin } from './settings/gst';
import { accountsOf } from './settings/social';
import { audience, averageEngagement, followerHistory, measured } from './stats/stats';

jest.mock('@/lib/config', () => ({ API_URL: 'http://api.test' }));

describe('finding creators', () => {
  const creator = (name: string, followerCount: number, rate: number) => ({ id: name, user: { name, socialAccounts: [{ platform: 'INSTAGRAM', followerCount, status: 'CONNECTED' }] }, niches: ['Food'], rate }) as unknown as CreatorProfile;
  const all = [creator('Asha', 9000, 0), creator('Ravi', 50000, 5000), creator('Mina', 120000, 20000)];
  const names = (filters = {}, sort = 'followers' as const, search = '') => findCreators(all, search, { ...NO_CREATOR_FILTERS, ...filters }, sort, (item) => (item as any).rate).map((item) => item.id);
  it('searches, filters and sorts', () => {
    expect(names()).toEqual(['Mina', 'Ravi', 'Asha']);
    expect(names({}, 'followers', 'rav')).toEqual(['Ravi']);
    // A creator without a price is not shown as cheap.
    expect(names({ maxRate: '10000' })).toEqual(['Ravi']);
    expect(names({}, 'rateLow' as never)).toEqual(['Ravi', 'Mina', 'Asha']);
  });
});

it('turns discovery filters into the query the API expects', () => {
  expect(discoverParams({ ...NO_FILTERS, budget: '2500000-' }, '  serum ')).toMatchObject({ search: 'serum', budgetCurrency: 'INR', minBudget: 2500000, maxBudget: undefined });
  expect(discoverParams(NO_FILTERS, '')).not.toHaveProperty('minBudget');
  expect(activeFilterCount({ ...NO_FILTERS, match: '70', fundedOnly: true })).toBe(2);
});

it('checks GST numbers', () => {
  expect(cleanGstin(' 27abcde1234f1z5x ')).toBe('27ABCDE1234F1Z5');
  expect(isGstin('27ABCDE1234F1Z5')).toBe(true);
  expect(isGstin('27ABCDE1234F1A5')).toBe(false);
  expect(gstState('07ABCDE1234F1Z5')).toBe('Delhi');
});

it('matches connected accounts to a platform', () => {
  const accounts = [{ platform: 'TWITTER', status: 'CONNECTED' }, { platform: 'INSTAGRAM', status: 'DISCONNECTED' }] as never;
  expect(accountsOf('x', accounts)).toHaveLength(1);
  expect(accountsOf('instagram', accounts)).toHaveLength(0);
});

describe('statistics', () => {
  const account = (extra = {}) => ({ followerCount: 10, engagementRate: 0, performance: [], ...extra }) as never;
  it('keeps a missing number apart from zero', () => {
    expect(measured([account()], 'reach')).toBeNull();
    expect(measured([account({ performance: [{ recordedAt: '2026-01-01', reach: 0 }] })], 'reach')).toBe(0);
    expect(averageEngagement([account(), account({ engagementRate: 4 })])).toBe(4);
  });

  it('keeps one follower count a day inside the period', () => {
    const now = Date.parse('2026-01-31T00:00:00Z');
    const history = followerHistory([{ recordedAt: '2026-01-30T01:00:00Z', followerCount: 5 }, { recordedAt: '2026-01-30T09:00:00Z', followerCount: 6 }, { recordedAt: '2025-01-01T00:00:00Z', followerCount: 1 }] as never, 30, now);
    expect(history.map((point) => point.value)).toEqual([6]);
  });

  it('uses the largest account that has audience data', () => {
    expect(audience([account({ followerCount: 99 }), account({ audienceCities: [{ cityName: 'Pune', percentage: 20 }, { cityName: 'Delhi', percentage: 60 }] })], 'city').map((slice) => slice.label)).toEqual(['Delhi', 'Pune']);
  });
});
