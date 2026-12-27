import { api } from './api';

export interface ProfileSummary {
  id: string;
  userId: string;
  displayName: string;
  handle?: string;
  avatarUrl?: string | null;
  logoUrl?: string | null;
  companyName?: string;
  currency?: string;
  completionPercentage: number;
  isOnboardingCompleted: boolean;
}

export interface OnboardingProgress {
  role: 'BRAND' | 'INFLUENCER';
  profileReady: boolean;
  [step: string]: unknown;
}

export interface BrandProduct { id: string; name: string; imageUrl?: string | null; productUrl?: string | null; category?: string | null; price?: string | null; description?: string | null }

export const ProfileService = {
  summary: (isBrand: boolean) => api.get<ProfileSummary>(`/${isBrand ? 'brand' : 'influencer'}/profile/summary`),
  onboarding: () => api.get<OnboardingProgress>('/auth/onboarding/progress'),
  creator: () => api.get<any>('/influencer/profile'),
  updateCreator: (section: 'profile' | 'creator-details' | 'portfolio' | 'payment-details', body: unknown) => api.put<any>(`/influencer/${section}`, body),
  brand: () => api.get<any>('/brand/profile'),
  updateBrand: (section: 'company-info' | 'campaign-goals' | 'target-influencers' | 'escrow-setup', body: unknown) => api.put<any>(`/brand/${section}`, body),
  addProduct: (body: Omit<BrandProduct, 'id'>) => api.post<BrandProduct>('/brand/products', body),
  removeProduct: (id: string) => api.delete(`/brand/products/${id}`),
};
