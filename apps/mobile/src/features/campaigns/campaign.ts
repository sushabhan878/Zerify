import type { CampaignItem } from '@/services/campaign.service';
import type { ToneName } from '@/theme';
import { daysUntil } from '@/utils/dates';
import { humanize } from '@/utils/text';

type Money = (amount: number | string | null | undefined, from?: string | null) => string;

export const PAYMENT_MODELS: Record<string, string> = {
  FIXED: 'Fixed fee',
  NEGOTIABLE: 'Negotiable',
  RANGE: 'Budget range',
  PERFORMANCE_BASED: 'Performance based',
  COMMISSION: 'Commission',
  HYBRID: 'Fixed + commission',
  BARTER: 'Product barter',
};

export const paymentModel = (model?: string | null) => PAYMENT_MODELS[model || ''] || humanize(model) || 'Not set';

/** What one creator can earn, from the campaign's own figures. */
export function compensationText(campaign: CampaignItem, money: Money): string {
  const { budgetMinPerInfluencer: min, budgetMaxPerInfluencer: max, budgetCurrency: currency } = campaign;
  if (campaign.budgetPaymentModel === 'BARTER') return campaign.barterItems || 'Product barter';
  if (min && max && min !== max) return `${money(min, currency)} – ${money(max, currency)}`;
  if (min || max) return money(min || max, currency);
  if (campaign.performanceRate) return `${money(campaign.performanceRate, currency)}${campaign.performanceMetric ? ` per ${humanize(campaign.performanceMetric).toLowerCase()}` : ''}`;
  return 'Open to proposals';
}

/** Why a creator cannot apply, or undefined when they can. */
export function closedReason(campaign: CampaignItem): string | undefined {
  const availability = (campaign as any).applicationAvailability as { isOpen: boolean; reason?: string } | undefined;
  if (availability && !availability.isOpen) return availability.reason || 'Applications are closed';
  const days = daysUntil(campaign.applicationDeadline);
  return days !== null && days < 0 ? 'The application deadline has passed' : undefined;
}

export function deadlineText(value?: string | null): string {
  const days = daysUntil(value);
  if (days === null) return 'No deadline';
  if (days < 0) return 'Closed';
  if (days === 0) return 'Closes today';
  return days === 1 ? 'Closes tomorrow' : `${days} days left`;
}

const STATUS: Record<string, { label: string; tone: ToneName }> = {
  DRAFT: { label: 'Draft', tone: 'slate' },
  OPEN: { label: 'Open', tone: 'emerald' },
  FILLING: { label: 'Filling', tone: 'cyan' },
  ACTIVE: { label: 'Active', tone: 'purple' },
  PAUSED: { label: 'Paused', tone: 'amber' },
  COMPLETED: { label: 'Completed', tone: 'blue' },
  CANCELLED: { label: 'Cancelled', tone: 'rose' },
  DELETED: { label: 'Deleted', tone: 'rose' },
};
export const campaignStatus = (status: string) => STATUS[status] || { label: humanize(status), tone: 'slate' as ToneName };

export const objectives = (value?: string[] | string) => (Array.isArray(value) ? value : value ? [value] : []).map(humanize);
