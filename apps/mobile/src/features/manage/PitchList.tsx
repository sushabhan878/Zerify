import React, { useState } from 'react';
import { Inbox, Scale } from 'lucide-react-native';
import { router } from 'expo-router';
import { useOpenChat } from '@/hooks/useOpenChat';
import type { CampaignApplicationItem } from '@/services/application.service';
import type { CampaignOfferItem } from '@/services/offer.service';
import { Button, EmptyState, Tabs } from '@/ui';
import { CounterSheet } from '../offers/CounterSheet';
import { PITCH_TABS, applicantOf, pendingOffer, pitchState, type PitchTab } from './applicant';
import { useBrandRefresh } from './brandData';
import { CompareSheet } from './CompareSheet';
import { PitchCard } from './PitchCard';
import { PitchSheet } from './PitchSheet';
import { SendOfferSheet } from './SendOfferSheet';
import { usePitchActions } from './usePitchActions';

const MAX_COMPARE = 3;

/** Pitches with every decision a brand can make about them. Used for one campaign and for the shortlist across campaigns. */
export function PitchList({ applications, offers, showCampaign, initialTab = 'ALL', empty }: { applications: CampaignApplicationItem[]; offers?: CampaignOfferItem[]; showCampaign?: boolean; initialTab?: PitchTab; empty: { title: string; message: string } }) {
  const chat = useOpenChat();
  const actions = usePitchActions();
  const refresh = useBrandRefresh();
  const [tab, setTab] = useState<PitchTab>(initialTab);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [offerTo, setOfferTo] = useState<CampaignApplicationItem | null>(null);
  const [counterTo, setCounterTo] = useState<CampaignApplicationItem | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [comparing, setComparing] = useState(false);
  const groups = applications.map((application) => ({ application, tab: pitchState(application, offers).tab }));
  const shown = groups.filter((entry) => tab === 'ALL' || entry.tab === tab);
  const find = (id: string | null) => applications.find((application) => application.id === id) ?? null;
  const chosen = selected.map(find).filter((item): item is CampaignApplicationItem => !!item);
  const toggle = (id: string) => setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id].slice(-MAX_COMPARE)));
  const detail = find(detailId);
  // One sheet at a time: phones cannot open a second one while the first is still closing.
  const leaveDetail = (next: () => void) => { if (!detailId) return next(); setDetailId(null); setTimeout(next, 320); };
  const buttons = (application: CampaignApplicationItem) => ({ offers, actions, onOffer: () => leaveDetail(() => setOfferTo(application)), onCounter: () => leaveDetail(() => setCounterTo(application)) });
  const counterOffer = counterTo ? pendingOffer(counterTo, offers) ?? null : null;

  if (!applications.length) return <EmptyState icon={Inbox} title={empty.title} message={empty.message} />;
  return (
    <>
      <Tabs items={PITCH_TABS.map((item) => ({ ...item, count: groups.filter((entry) => item.value === 'ALL' || entry.tab === item.value).length }))} value={tab} onChange={setTab} />
      {applications.length > 1 ? <Button size="sm" variant="outline" icon={Scale} title={chosen.length > 1 ? `Compare ${chosen.length} creators` : 'Select 2 or 3 creators to compare'} disabled={chosen.length < 2} onPress={() => setComparing(true)} /> : null}
      {shown.length ? shown.map(({ application }) => {
        const creator = applicantOf(application);
        return <PitchCard key={application.id} application={application} {...buttons(application)} showCampaign={showCampaign} compare={applications.length > 1 ? { selected: selected.includes(application.id), toggle: () => toggle(application.id) } : undefined} onOpen={() => setDetailId(application.id)} messaging={chat.pendingKey === application.id} onMessage={() => chat.open(creator.userId, application.campaignId, application.id)} />;
      }) : <EmptyState icon={Inbox} title="Nothing here" message="No pitches in this tab." action={{ title: 'Show all', onPress: () => setTab('ALL') }} />}
      <PitchSheet application={detail} {...(detail ? buttons(detail) : { offers, actions, onOffer: () => undefined, onCounter: () => undefined })} onClose={() => setDetailId(null)} onProfile={() => { if (!detail) return; setDetailId(null); router.push(`/creator/${detail.influencerProfileId}`); }} />
      <SendOfferSheet application={offerTo} onClose={() => setOfferTo(null)} />
      <CounterSheet offer={counterOffer} recipient={counterTo ? applicantOf(counterTo).name : 'the creator'} onClose={() => setCounterTo(null)} onSent={refresh} />
      <CompareSheet applications={chosen} open={comparing} onClose={() => setComparing(false)} />
    </>
  );
}
