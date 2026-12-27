import type { ParticipantDeliverableItem } from '@/services/deliverable.service';
import { isComplete, isOverdue, nextAction } from '@/services/deliverable-workflow';
import type { ToneName } from '@/theme';

export type Stage = 'PRODUCTION' | 'REVIEW' | 'PUBLISH' | 'COMPLETED' | 'ENDED';
const STAGES: Record<string, Stage> = { COMPLETED: 'COMPLETED', AWAITING_PUBLICATION: 'PUBLISH', UNDER_REVIEW: 'REVIEW', CANCELLED: 'ENDED', DELETED: 'ENDED' };
export const STAGE_STYLE: Record<Stage, { label: string; tone: ToneName }> = {
  PRODUCTION: { label: 'In production', tone: 'purple' },
  REVIEW: { label: 'In review', tone: 'amber' },
  PUBLISH: { label: 'Ready to publish', tone: 'cyan' },
  COMPLETED: { label: 'Completed', tone: 'emerald' },
  ENDED: { label: 'Ended', tone: 'slate' },
};

export function summarize(participant: any) {
  const items: ParticipantDeliverableItem[] = participant.deliverables ?? [];
  const action = nextAction(participant);
  const open = items.filter((item) => !isComplete(item));
  const due = open
    .map((item) => (['READY_TO_PUBLISH', 'APPROVED', 'PUBLISHED'].includes(item.status) ? item.requirements?.publicationDeadline || item.dueDate : item.dueDate))
    .filter((value): value is string => !!value)
    .sort()[0];
  return {
    action,
    stage: STAGES[action.state] ?? 'PRODUCTION',
    done: items.length - open.length,
    total: items.length,
    percent: items.length ? Math.round(((items.length - open.length) / items.length) * 100) : 0,
    deadline: due || (participant.campaign?.endDate as string | undefined),
    overdue: items.some(isOverdue),
  };
}

const STATUS: Record<string, { label: string; tone: ToneName }> = {
  PENDING: { label: 'To do', tone: 'slate' },
  IN_PROGRESS: { label: 'In progress', tone: 'purple' },
  SUBMITTED: { label: 'In review', tone: 'amber' },
  REVISION_REQUESTED: { label: 'Changes requested', tone: 'rose' },
  APPROVED: { label: 'Approved', tone: 'emerald' },
  READY_TO_PUBLISH: { label: 'Ready to publish', tone: 'cyan' },
  PUBLISHED: { label: 'Awaiting verification', tone: 'blue' },
  VERIFIED: { label: 'Verified', tone: 'emerald' },
  DELIVERABLE_REJECTED: { label: 'Rejected', tone: 'rose' },
  REJECTED: { label: 'Rejected', tone: 'rose' },
};
export const deliverableStatus = (status: string) => STATUS[status] ?? { label: status, tone: 'slate' as ToneName };

/** Same order as the website: by title with numbers in natural order, then by due date. */
export const sortDeliverables = (items: ParticipantDeliverableItem[] = []) =>
  [...items].sort((a, b) => (a.title || '').localeCompare(b.title || '', undefined, { numeric: true, sensitivity: 'base' }) || (a.dueDate || '').localeCompare(b.dueDate || ''));

/** A collaboration can be reviewed once the work or the campaign has ended. */
export const canReview = (participant: any) =>
  participant.campaign?.status !== 'DELETED' &&
  (participant.status === 'PARTICIPANT_COMPLETED' || (participant.status === 'PARTICIPANT_ACTIVE' && ['COMPLETED', 'CANCELLED'].includes(participant.campaign?.status)));

/** Fees that were credited to creators' balances. The server's own "paid" totals only know older direct payouts. */
export const releasedFees = (participants: any[], convert: (amount: number, from?: string | null) => number) =>
  participants.filter((item) => item.allocationStatus === 'RELEASED').reduce((sum, item) => sum + convert(Number(item.agreedAmount) || 0, item.agreedCurrency), 0);
