import { api } from './api';

export type Role = 'BRAND' | 'INFLUENCER';

export interface AuthUser {
  id: string;
  email: string;
  name?: string | null;
  role: Role;
  brandProfile?: any;
  influencer?: any;
}

export interface AuthResult {
  accessToken: string;
  user: AuthUser;
}

export interface GoogleResult extends Partial<AuthResult> {
  requiresRegistration?: boolean;
  googleProfile?: { email: string; name?: string; avatarUrl?: string };
}

export const AuthService = {
  login: (email: string, password: string) => api.post<AuthResult>('/auth/login', { email, password }),
  google: (body: { accessToken: string; role?: Role; action: 'login' | 'register' }) => api.post<GoogleResult>('/auth/google', body),
  registerBrand: (body: Record<string, unknown>) => api.post<AuthResult>('/auth/brand/register', body),
  registerCreator: (body: Record<string, unknown>) => api.post<AuthResult>('/auth/influencer/register', body),
  sendOtp: (email: string, role: Role) => api.post<{ devCode?: string; message?: string }>('/auth/send-verification-otp', { email, role }),
  verifyOtp: (email: string, code: string) => api.post<{ verificationToken: string }>('/auth/verify-otp', { email, code }),
  requestPasswordReset: (email: string) => api.post<{ message?: string }>('/auth/password-reset/request', { email }),
  me: () => api.get<AuthUser>('/auth/me'),
  logout: () => api.post('/auth/logout'),
  realtimeTicket: () => api.post<{ token: string }>('/auth/realtime-ticket'),
};
