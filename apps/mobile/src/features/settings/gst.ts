import type { GstStatus } from '@/services/billing.service';
import type { ToneName } from '@/theme';

const STATES: Record<string, string> = { '01': 'Jammu & Kashmir', '02': 'Himachal Pradesh', '03': 'Punjab', '04': 'Chandigarh', '05': 'Uttarakhand', '06': 'Haryana', '07': 'Delhi', '08': 'Rajasthan', '09': 'Uttar Pradesh', '10': 'Bihar', '11': 'Sikkim', '12': 'Arunachal Pradesh', '13': 'Nagaland', '14': 'Manipur', '15': 'Mizoram', '16': 'Tripura', '17': 'Meghalaya', '18': 'Assam', '19': 'West Bengal', '20': 'Jharkhand', '21': 'Odisha', '22': 'Chhattisgarh', '23': 'Madhya Pradesh', '24': 'Gujarat', '27': 'Maharashtra', '29': 'Karnataka', '30': 'Goa', '32': 'Kerala', '33': 'Tamil Nadu', '34': 'Puducherry', '36': 'Telangana', '37': 'Andhra Pradesh', '38': 'Ladakh' };

export const cleanGstin = (value: string) => value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 15);
export const isGstin = (value: string) => /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(value);
export const gstState = (gstin: string) => STATES[gstin.slice(0, 2)] || '';

export const GST_STATUS: Record<GstStatus, { label: string; tone: ToneName }> = {
  VERIFIED: { label: 'Verified', tone: 'emerald' }, PENDING: { label: 'Checking', tone: 'blue' }, UNVERIFIED: { label: 'Not verified', tone: 'slate' }, INACTIVE: { label: 'Inactive', tone: 'amber' },
  MISMATCH: { label: 'Name differs', tone: 'amber' }, FAILED: { label: 'Check failed', tone: 'rose' }, REVIEW_REQUIRED: { label: 'Needs review', tone: 'amber' },
};
