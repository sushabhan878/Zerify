import { useMutation } from '@tanstack/react-query';
import { messageOf } from '@/services/api';
import { CampaignService, type CampaignItem } from '@/services/campaign.service';
import { useConfirm, useToast } from '@/ui';
import { useBrandRefresh } from './brandData';

type Action = 'publish' | 'pause' | 'resume' | 'close' | 'complete' | 'remove';
const RUN: Record<Action, (id: string) => Promise<unknown>> = {
  publish: CampaignService.publishCampaign, pause: CampaignService.pauseCampaign, resume: CampaignService.startCampaign, close: CampaignService.closeApplications, complete: CampaignService.completeCampaign, remove: CampaignService.deleteCampaign,
};
const DONE: Record<Action, string> = {
  publish: 'Your campaign is live. Creators can apply now.', pause: 'Campaign paused', resume: 'Campaign is active again', close: 'Applications closed', complete: 'Campaign completed', remove: 'Campaign deleted. Applicants and collaborators are being told.',
};
const ASK: Record<Action, (title: string) => { title: string; message: string; confirmLabel: string; danger?: boolean }> = {
  publish: (title) => ({ title: 'Publish this campaign?', message: `“${title}” becomes visible to creators and starts receiving pitches.`, confirmLabel: 'Publish' }),
  pause: (title) => ({ title: 'Pause this campaign?', message: `“${title}” stops accepting new pitches. Running collaborations are paused too: creators cannot submit work until you start the campaign again.`, confirmLabel: 'Pause' }),
  resume: (title) => ({ title: 'Resume this campaign?', message: `“${title}” becomes active again and collaborations continue.`, confirmLabel: 'Resume' }),
  close: (title) => ({ title: 'Close applications?', message: `No new creators can apply to “${title}”. This cannot be reopened. Current collaborations continue.`, confirmLabel: 'Close applications' }),
  complete: (title) => ({ title: 'Complete this campaign?', message: `“${title}” closes. Remaining applications and pending offers are closed too.`, confirmLabel: 'Complete' }),
  remove: (title) => ({ title: `Delete “${title}”?`, message: 'It is removed from listings, and all applicants and collaborators are told. Your records of applications and payments are kept. This cannot be undone.', confirmLabel: 'Delete and notify', danger: true }),
};

export const isLive = (campaign: Pick<CampaignItem, 'status'>) => ['OPEN', 'FILLING', 'ACTIVE'].includes(campaign.status);
export const canEdit = (campaign: Pick<CampaignItem, 'status'>) => !['COMPLETED', 'CANCELLED', 'DELETED'].includes(campaign.status);
/** The server refuses to complete a campaign while anyone is still working on it. */
export const canComplete = (campaign: Pick<CampaignItem, 'status'>, participants: any[]) =>
  ['ACTIVE', 'FILLING', 'PAUSED'].includes(campaign.status)
  && participants.some((item) => item.status === 'PARTICIPANT_COMPLETED')
  && !participants.some((item) => ['CONFIRMED', 'PARTICIPANT_ACTIVE'].includes(item.status));

export function useCampaignActions(campaign?: Pick<CampaignItem, 'id' | 'title'>, onRemoved?: () => void) {
  const toast = useToast();
  const confirm = useConfirm();
  const refresh = useBrandRefresh();
  const run = useMutation({
    mutationFn: ({ action, id }: { action: Action; id: string }) => RUN[action](id),
    onSuccess: (_, { action }) => { toast.success(DONE[action]); if (action === 'remove') onRemoved?.(); },
    onError: (error) => toast.error(messageOf(error)),
    onSettled: () => refresh(),
  });
  return {
    pending: run.isPending ? run.variables.action : null,
    ask: async (action: Action) => { if (campaign && !run.isPending && (await confirm(ASK[action](campaign.title)))) run.mutate({ action, id: campaign.id }); },
  };
}
