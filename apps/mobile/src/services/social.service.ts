import { api } from './api';

/** One stored measurement. Platforms leave out what they do not report. */
export interface AccountSnapshot {
  recordedAt: string;
  followerCount?: number | null;
  reach?: number | null;
  impressions?: number | null;
  views?: number | null;
  likes?: number | null;
  comments?: number | null;
  shares?: number | null;
  saves?: number | null;
}
interface Share { percentage?: number | null; count?: number }

export interface SocialAccount {
  id: string;
  platform: string;
  username?: string | null;
  handle?: string | null;
  avatar?: string | null;
  followerCount: number;
  engagementRate: number;
  profileUrl?: string | null;
  status: string;
  connectedAt?: string;
  updatedAt?: string;
  performance?: AccountSnapshot[];
  audienceGenders?: (Share & { gender: string; label?: string | null })[];
  audienceAgeGroups?: (Share & { ageRange: string; label?: string | null })[];
  audienceCountries?: (Share & { countryCode: string; countryName?: string | null })[];
  audienceCities?: (Share & { cityName: string })[];
}

export type ConnectablePlatform = 'instagram' | 'facebook' | 'youtube' | 'linkedin' | 'x' | 'threads';
const LOGIN_PATHS: Record<ConnectablePlatform, string> = { instagram: 'instagram', facebook: 'meta', youtube: 'youtube', linkedin: 'linkedin', x: 'x', threads: 'threads' };

export const SocialService = {
  accounts: () => api.get<{ data: SocialAccount[] }>('/social/accounts').then((result) => result.data ?? []),
  analytics: (id: string) => api.get<{ data: SocialAccount }>(`/social/accounts/${id}/analytics`).then((result) => result.data),
  loginUrl: (platform: ConnectablePlatform) => api.get<{ data?: { url?: string } }>(`/social/${LOGIN_PATHS[platform]}/login`).then((result) => result.data?.url),
  disconnect: (id: string) => api.delete(`/social/accounts/${id}`),
  sync: (id: string) => api.post<any>(`/social/accounts/${id}/sync`),
  syncAll: () => api.post<any>('/social/accounts/sync-all'),
  facebookPages: () => api.get<any>('/social/facebook/pages').then((result) => (result.data?.pages ?? result.pages ?? []) as { id: string; name: string; isConnected?: boolean }[]),
  selectFacebookPages: (pageIds: string[]) => api.post('/social/facebook/pages/select', { pageIds }),
};
