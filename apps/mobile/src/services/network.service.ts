import { api } from './api';

export type RelationshipTag = 'PREFERRED' | 'REPEAT_SPONSOR' | 'COMPLETED';

export interface BrandPartner {
  id: string;
  brandProfileId: string;
  name: string;
  industry?: string | null;
  logoUrl?: string | null;
  website?: string | null;
  location?: string | null;
  totalDeals: number;
  paidByCurrency?: { amount: number; currency: string }[];
  lastWorked?: string;
  contactPerson?: string;
  verified?: boolean;
  relationshipTag: RelationshipTag;
  rating?: number | null;
  notes?: string | null;
  pastCampaignsList?: string[];
}

export const NetworkService = {
  list: () => api.get<BrandPartner[]>('/influencer/my-network'),
  setTag: (id: string, tag: RelationshipTag) => api.put(`/influencer/my-network/${id}/tag`, { tag }),
};
