import { ALL_INDUSTRIES_GROUPED } from '@/constants/categories';

export interface DiscoverFilters {
  category: string;
  budget: string;
  match: string;
  platform: string;
  type: string;
  tier: string;
  verifiedOnly: boolean;
  fundedOnly: boolean;
  sort: string;
}

export const NO_FILTERS: DiscoverFilters = { category: '', budget: '', match: '', platform: '', type: '', tier: '', verifiedOnly: false, fundedOnly: false, sort: 'NEWEST' };

export const SORTS = [
  { value: 'NEWEST', label: 'Newest posted' },
  { value: 'BEST_MATCH', label: 'Best match' },
  { value: 'HIGHEST_BUDGET', label: 'Highest budget' },
  { value: 'LOWEST_BUDGET', label: 'Lowest budget' },
  { value: 'DEADLINE', label: 'Ending soon' },
];

export const BUDGETS = [
  { value: '0-50000', label: 'Under ₹50,000' },
  { value: '50000-200000', label: '₹50,000 – ₹2,00,000' },
  { value: '200000-500000', label: '₹2,00,000 – ₹5,00,000' },
  { value: '500000-1000000', label: '₹5,00,000 – ₹10,00,000' },
  { value: '1000000-2500000', label: '₹10,00,000 – ₹25,00,000' },
  { value: '2500000-', label: '₹25,00,000+' },
];
export const MATCHES = [50, 70, 80, 90].map((score) => ({ value: String(score), label: `${score}%+` }));
export const PLATFORMS = ['Instagram', 'YouTube', 'TikTok', 'LinkedIn', 'Twitter', 'Facebook', 'Threads'];
export const TIERS = [
  { value: '1000-10000', label: 'Nano (1K–10K)' },
  { value: '10000-50000', label: 'Micro (10K–50K)' },
  { value: '50000-250000', label: 'Mid (50K–250K)' },
  { value: '250000-', label: 'Macro (250K+)' },
];

const TYPE_TERMS: Record<string, string[]> = {
  'Reel / Short': ['reel', 'short'],
  'YouTube Video': ['YouTube Video', 'dedicated video'],
  'Static Post': ['static', 'photo', 'image', 'feed post'],
  'Story Set': ['story', 'stories'],
  'UGC Video': ['UGC'],
  'Review & Demo': ['review', 'demo'],
};
export const TYPES = Object.keys(TYPE_TERMS);

const bounds = (range: string) => range.split('-').map((part) => (part ? Number(part) : undefined));

export const activeFilterCount = (filters: DiscoverFilters) =>
  [filters.category, filters.budget, filters.match, filters.platform, filters.type, filters.tier, filters.verifiedOnly, filters.fundedOnly].filter(Boolean).length;

export function discoverParams(filters: DiscoverFilters, search: string) {
  const group = ALL_INDUSTRIES_GROUPED.find((entry) => entry.category === filters.category);
  const [minBudget, maxBudget] = bounds(filters.budget);
  const [minFollowers, maxFollowers] = bounds(filters.tier);
  return {
    search: search.trim() || undefined,
    industries: filters.category ? [filters.category, ...(group?.items ?? [])] : undefined,
    platform: filters.platform || undefined,
    deliverableTypes: TYPE_TERMS[filters.type],
    minMatchScore: filters.match || undefined,
    ...(filters.budget ? { budgetCurrency: 'INR', minBudget: minBudget || undefined, maxBudget } : {}),
    minFollowers: filters.tier ? minFollowers : undefined,
    maxFollowers: filters.tier ? maxFollowers : undefined,
    verifiedBrandsOnly: filters.verifiedOnly || undefined,
    fundedOnly: filters.fundedOnly || undefined,
    sort: filters.sort,
  };
}
