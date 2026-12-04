import { ALL_INDUSTRIES_GROUPED } from '@/constants/categories';
import type { CampaignQuickFilterState } from './CampaignQuickFilters';
import type { CampaignAdvancedFilterState } from './CampaignAdvancedFiltersModal';

const sortOptions: Record<string, string> = {
  matchScore: 'BEST_MATCH',
  highestBudget: 'HIGHEST_BUDGET',
  lowestBudget: 'LOWEST_BUDGET',
  endingSoon: 'DEADLINE',
  newest: 'NEWEST',
};

const deliverableTypes: Record<string, string[]> = {
  'Reel / Short': ['reel', 'short'],
  'YouTube Video': ['YouTube Video', 'dedicated video'],
  'Static Post': ['static', 'photo', 'image', 'feed post'],
  'Story Set': ['story', 'stories'],
  'UGC Video': ['UGC'],
  'Review & Demo': ['review', 'demo'],
};

const payoutModels: Record<string, string[]> = {
  'Fixed Fee': ['FIXED', 'NEGOTIABLE', 'RANGE'],
  'Paid + Commission': ['COMMISSION', 'PERFORMANCE_BASED', 'HYBRID'],
  'Product Barter': ['BARTER'],
};

const followerTiers: Record<string, [number, number?]> = {
  'Nano (1K-10K)': [1000, 10000],
  'Micro (10K-50K)': [10000, 50000],
  'Mid (50K-250K)': [50000, 250000],
  'Macro (250K+)': [250000],
};

function budgetFilters(range: string, currency: string) {
  const bounds = Array.from(range.replace(/,/g, '').matchAll(/(\d+)(K)?/g), (match) => (
    Number(match[1]) * (match[2] ? 1000 : 1)
  ));
  if (!bounds.length) return {};
  const budgetCurrency = currency === 'INR' ? 'INR' : 'USD';
  if (range.startsWith('Under')) return { budgetCurrency, maxBudget: bounds[0] };
  return { budgetCurrency, minBudget: bounds[0], maxBudget: bounds[1] };
}

export function campaignDiscoveryQuery(
  filters: CampaignQuickFilterState,
  advanced: CampaignAdvancedFilterState,
  search: string,
  sort: string,
  currency: string,
) {
  const group = ALL_INDUSTRIES_GROUPED.find((entry) => entry.category === filters.category || entry.slug === filters.category);
  const [minFollowers, maxFollowers] = followerTiers[advanced.creatorTier] ?? [];
  return {
    search: search.trim() || undefined,
    industries: filters.category === 'All' ? undefined : [filters.category, ...(group?.items ?? [])],
    platform: ['All Platforms', 'All'].includes(filters.platform) ? undefined : filters.platform,
    deliverableTypes: deliverableTypes[filters.campaignType],
    paymentModels: payoutModels[advanced.payoutModel],
    minMatchScore: filters.minMatchScore || undefined,
    minFollowers,
    maxFollowers,
    verifiedBrandsOnly: advanced.isVerifiedOnly || undefined,
    fundedOnly: advanced.isEscrowOnly || undefined,
    sort: sortOptions[sort] ?? 'NEWEST',
    ...budgetFilters(filters.budgetRange, currency),
  };
}
