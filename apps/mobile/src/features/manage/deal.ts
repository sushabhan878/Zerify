import { isComplete } from '@/services/deliverable-workflow';
import type { ToneName } from '@/theme';

export type DealTab = 'ACTIVE' | 'COMPLETED' | 'CANCELLED' | 'ALL';
const ENDED: Record<string, DealTab> = { PARTICIPANT_COMPLETED: 'COMPLETED', PARTICIPANT_CANCELLED: 'CANCELLED' };

/** One hired creator, seen by the brand. */
export function dealOf(participant: any) {
  const profile = participant.influencerProfile ?? {};
  const handle = String(profile.handle || '').replace(/^@+/, '');
  const items: any[] = participant.deliverables ?? [];
  const done = items.filter(isComplete).length;
  const waiting = items.filter((item) => ['SUBMITTED', 'PUBLISHED'].includes(item.status) && !isComplete(item)).length;
  const tab = ENDED[participant.status] ?? 'ACTIVE';
  const stage: { label: string; tone: ToneName } =
    tab === 'COMPLETED' ? { label: 'Completed', tone: 'emerald' }
      : tab === 'CANCELLED' ? { label: 'Cancelled', tone: 'slate' }
        : participant.status === 'CONFIRMED' ? { label: 'Ready to start', tone: 'cyan' }
          : waiting ? { label: 'Needs your review', tone: 'amber' }
            : items.length > 0 && done === items.length ? { label: 'Ready to close', tone: 'emerald' }
              : items.some((item) => item.status === 'REVISION_REQUESTED') ? { label: 'Changes requested', tone: 'rose' }
                : { label: 'In production', tone: 'purple' };
  return {
    name: (profile.user?.name || handle || 'Creator') as string,
    handle: handle && `@${handle}`,
    avatarUrl: profile.avatarUrl as string | undefined,
    profileId: (profile.id || participant.influencerProfileId) as string,
    userId: (profile.userId || profile.user?.id) as string | undefined,
    done, total: items.length, waiting, tab, stage,
    percent: items.length ? Math.round((done / items.length) * 100) : 0,
    allDone: items.length > 0 && done === items.length,
  };
}
