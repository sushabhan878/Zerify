import { CampaignStatus } from '@prisma/client';

export const APPLICATION_CAMPAIGN_STATES: CampaignStatus[] = [
  CampaignStatus.OPEN, CampaignStatus.FILLING, CampaignStatus.ACTIVE,
];

interface CampaignApplicationWindow {
  status: CampaignStatus;
  applicationDeadline?: Date | null;
  applicationsClosedAt?: Date | null;
}

export function campaignApplicationAvailability(campaign: CampaignApplicationWindow, now = Date.now()) {
  if (campaign.applicationsClosedAt || !APPLICATION_CAMPAIGN_STATES.includes(campaign.status)) {
    return { isOpen: false, reason: 'Applications for this campaign are closed.' };
  }

  if (campaign.applicationDeadline) {
    const deadline = new Date(campaign.applicationDeadline);
    if (deadline.getTime() % 86_400_000 === 0) deadline.setUTCHours(23, 59, 59, 999);
    if (now > deadline.getTime()) {
      return { isOpen: false, reason: 'The application deadline for this campaign has passed.' };
    }
  }

  return { isOpen: true };
}
