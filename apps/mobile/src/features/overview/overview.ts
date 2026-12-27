import type { BrandOverviewData } from '@/services/brand-overview.service';
import { isComplete } from '@/services/deliverable-workflow';

type Convert = (amount: number, from?: string | null) => number;
export interface Month { key: string; label: string; pitches: number; hires: number }
export interface Activity { id: string; kind: 'pitch' | 'hire' | 'campaign'; text: string; detail: string; at: string; campaignId: string }

const LIVE = ['OPEN', 'FILLING', 'ACTIVE'];

export function summarizeOverview(data: BrandOverviewData, convert: Convert) {
  const { campaigns } = data;
  const people = campaigns.flatMap((campaign) => campaign.participants);
  const pitches = campaigns.flatMap((campaign) => campaign.applications);
  const work = people.flatMap((person) => person.deliverables);
  const paid = campaigns.reduce((sum, campaign) => sum + convert(campaign.paidOutAmount || 0, campaign.currency), 0);
  return {
    live: campaigns.filter((campaign) => LIVE.includes(campaign.status)).length,
    paid,
    hires: people.filter((person) => person.status !== 'PARTICIPANT_CANCELLED').length,
    activeCreators: new Set(people.filter((person) => ['CONFIRMED', 'PARTICIPANT_ACTIVE'].includes(person.status)).map((person) => person.influencerProfileId)).size,
    pitches: pitches.length,
    waiting: pitches.filter((pitch) => ['APPLIED', 'UNDER_REVIEW'].includes(pitch.status)).length,
    done: work.filter((item) => isComplete(item as never)).length,
    deliverables: work.length,
  };
}

/** The last six calendar months, oldest first. Months without activity stay in the chart as zero. */
export function monthlyActivity(data: BrandOverviewData, now = new Date()): Month[] {
  const months: Month[] = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1);
    return { key: `${date.getFullYear()}-${date.getMonth()}`, label: date.toLocaleDateString('en-IN', { month: 'short' }), pitches: 0, hires: 0 };
  });
  const add = (value: string, field: 'pitches' | 'hires') => {
    const date = new Date(value);
    const month = months.find((item) => item.key === `${date.getFullYear()}-${date.getMonth()}`);
    if (month) month[field] += 1;
  };
  data.campaigns.forEach((campaign) => {
    campaign.applications.forEach((item) => add(item.submittedAt, 'pitches'));
    campaign.participants.forEach((item) => add(item.joinedAt, 'hires'));
  });
  return months;
}

export function recentActivity(data: BrandOverviewData, limit = 6): Activity[] {
  return data.campaigns
    .flatMap((campaign): Activity[] => [
      { id: campaign.id, kind: 'campaign', text: 'Campaign created', detail: campaign.title, at: campaign.createdAt, campaignId: campaign.id },
      ...campaign.applications.map((item): Activity => ({ id: item.id, kind: 'pitch', text: 'New pitch received', detail: campaign.title, at: item.submittedAt, campaignId: campaign.id })),
      ...campaign.participants.map((item): Activity => ({ id: item.id, kind: 'hire', text: `${item.name || 'A creator'} joined`, detail: campaign.title, at: item.joinedAt, campaignId: campaign.id })),
    ])
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, limit);
}

/** Creators ordered by finished deliverables. Only people who have finished something are listed. */
export function topCreators(data: BrandOverviewData, limit = 5) {
  const people = new Map<string, { id: string; name: string; done: number; campaigns: number }>();
  data.campaigns.forEach((campaign) => campaign.participants.forEach((item) => {
    const person = people.get(item.influencerProfileId) ?? { id: item.influencerProfileId, name: item.name || 'Creator', done: 0, campaigns: 0 };
    person.done += item.deliverables.filter((work) => isComplete(work as never)).length;
    person.campaigns += 1;
    people.set(person.id, person);
  }));
  return [...people.values()].filter((person) => person.done > 0).sort((a, b) => b.done - a.done).slice(0, limit);
}
