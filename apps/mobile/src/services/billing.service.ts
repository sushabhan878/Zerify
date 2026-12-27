import { api } from './api';

export type GstStatus = 'UNVERIFIED' | 'PENDING' | 'VERIFIED' | 'INACTIVE' | 'MISMATCH' | 'FAILED' | 'REVIEW_REQUIRED';
export interface GstRegistration {
  id: string;
  gstin: string;
  legalName?: string | null;
  tradeName?: string | null;
  providerGstStatus?: string | null;
  taxpayerType?: string | null;
  businessConstitution?: string | null;
  registrationDate?: string | null;
  principalPlaceAddress?: string | null;
  internalVerificationStatus: GstStatus;
  verifiedAt?: string | null;
  lastAttemptAt?: string | null;
}
export interface BillingProfile { id: string; legalName: string; billingEmail?: string | null; gstRegistrations: GstRegistration[] }
export interface GstAttempt { id: string; status: GstStatus; sanitizedMessage?: string | null; startedAt: string }

const path = (profileId: string, id = '') => `/billing-profiles/${profileId}/gst-registrations${id ? `/${id}` : ''}`;

export const BillingService = {
  profile: () => api.get<BillingProfile>('/billing-profiles/default'),
  addGst: (profileId: string, body: { gstin: string; businessName?: string; autoVerify: boolean }) => api.post(path(profileId), body),
  verifyGst: (profileId: string, id: string) => api.post(`${path(profileId, id)}/verify`, {}),
  resolveName: (profileId: string, id: string, body: { acceptProviderName: boolean; updatedBusinessName?: string }) => api.post(`${path(profileId, id)}/confirm-mismatch`, body),
  history: (profileId: string, id: string) => api.get<GstAttempt[]>(`${path(profileId, id)}/history`),
  removeGst: (profileId: string, id: string) => api.delete(path(profileId, id)),
};
