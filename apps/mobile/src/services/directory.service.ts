import { api } from './api';

export interface CompanyProfile {
  id: string;
  userId: string;
  companyName: string;
  logoUrl?: string | null;
  website?: string | null;
  industry?: string | null;
  location?: string | null;
  description?: string | null;
  foundedYear?: string | null;
  brandValues?: string[];
  primaryGoals?: string[];
  targetPlatforms?: string[];
  targetAudience?: { gender?: string; ageRanges?: string[]; interests?: string[]; locations?: string[] } | null;
  creatorTiers?: string[];
  creatorLocations?: string[];
  campaignBudget?: string | null;
  campaignFrequency?: string | null;
  currency?: string;
  products?: { id: string; name?: string; productName?: string; description?: string; imageUrl?: string; price?: number }[];
}

export interface CreatorProfile {
  id: string;
  userId: string;
  handle: string;
  bio?: string | null;
  location?: string | null;
  gender?: string | null;
  niches: string[];
  contentLanguages: string[];
  availableForBarter?: boolean;
  collaborationTypes: string[];
  minPricePerReel?: number | null;
  currency?: string;
  responseTime?: string | null;
  avatarUrl?: string | null;
  totalFollowers: number;
  totalReach: number;
  avgEngagementRate: number;
  pastDeliverables?: any[];
  user: { id: string; name: string; socialAccounts?: any[] };
}

export const DirectoryService = {
  companies: () => api.get<CompanyProfile[]>('/brand/discovery'),
  creators: () => api.get<CreatorProfile[]>('/influencer/discovery'),
  savedCreatorIds: () => api.get<string[]>('/brand/saved-creators'),
  savedCreators: () => api.get<any[]>('/brand/saved-creators/detailed'),
  toggleSavedCreator: (id: string) => api.post<any>(`/brand/saved-creators/${id}`),
};
