'use client';

import React, { useState } from 'react';
import {
  ArrowLeft,
  Layers,
  Sparkles,
} from 'lucide-react';
import DeliverableReviewCard from './DeliverableReviewCard';
import CompletedCollaborationPayment from './CompletedCollaborationPayment';
import ManageDeliverableOverviewCard from './ManageDeliverableOverviewCard';
import StartCampaignConfirmationModal from './StartCampaignConfirmationModal';
import BrandDepositFundsModal from '@/components/dashboard/payment-views/BrandDepositFundsModal';
import WorkspacePaymentEscrowCard from '@/components/dashboard/campaign-execution/WorkspacePaymentEscrowCard';
import WorkspaceNeedClarificationCard from '@/components/dashboard/campaign-execution/WorkspaceNeedClarificationCard';
import { useApiQuery } from '@/hooks/useApiQuery';
import { useToast } from '@/components/ui/Toast';
import { isComplete } from '@/services/deliverable-workflow';
import { DeliverableService } from '@/services/deliverable.service';
import { CampaignService, StartFundingQuote } from '@/services/campaign.service';

interface ParticipantDeliverablesPageProps {
  participant: any;
  campaign?: any;
  onBack: () => void;
  onRefresh: () => void;
  onViewProfile?: (creator: any) => void;
}

export default function ParticipantDeliverablesPage({
  participant,
  campaign,
  onBack,
  onRefresh,
  onViewProfile,
}: ParticipantDeliverablesPageProps) {
  const { toastError } = useToast();
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [liveCampaign, setLiveCampaign] = useState<any>(null);

  const campaignId = campaign?.id || participant?.campaignId;
  const paymentDetails = useApiQuery<{ allocationStatus: string; payouts: any[] }>(
    `/participants/${participant.id}`, Boolean(participant.id),
  );
  const funding = useApiQuery<StartFundingQuote>(`/campaigns/${campaignId}/start-funding`, isConfirmModalOpen && Boolean(campaignId));
  const [checkoutQuote, setCheckoutQuote] = useState<StartFundingQuote | null>(null);

  // Fetch real-time campaign details and slot metrics directly from DB
  React.useEffect(() => {
    if (!campaignId) return;
    CampaignService.getCampaignDetails(campaignId)
      .then((data) => {
        if (data) setLiveCampaign(data);
      })
      .catch((err) => console.error('Failed to fetch live campaign slot data:', err));
  }, [campaignId]);

  const profile = participant.influencerProfile || {};
  const rawHandle = profile.handle || profile.user?.name || 'Creator';
  const cleanHandle = rawHandle.replace(/^@+/, '');
  const displayName = profile.user?.name || cleanHandle;
  const avatarUrl = profile.avatarUrl || profile.user?.avatarUrl;

  const deliverables = React.useMemo(() => {
    return [...(participant?.deliverables || [])].sort((a: any, b: any) => {
      const titleA = a.title || '';
      const titleB = b.title || '';
      const cmp = titleA.localeCompare(titleB, undefined, { numeric: true, sensitivity: 'base' });
      if (cmp !== 0) return cmp;
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      if (timeA && timeB && timeA !== timeB) return timeA - timeB;
      const dueA = a.dueDate ? new Date(a.dueDate).getTime() : 0;
      const dueB = b.dueDate ? new Date(b.dueDate).getTime() : 0;
      return dueA - dueB;
    });
  }, [participant?.deliverables]);
  const completedCount = deliverables.filter(isComplete).length;
  const isAllDone = deliverables.length > 0 && deliverables.every(isComplete);
  const isCompleted = participant.status === 'PARTICIPANT_COMPLETED';

  // Live slot calculations directly reflecting database state
  const currentCampaign = liveCampaign || campaign || participant?.campaign;
  const targetSlots =
    currentCampaign?.targetParticipants ||
    currentCampaign?.maxParticipants ||
    10;

  const filledSlots =
    Array.isArray(currentCampaign?.participants) && currentCampaign.participants.length > 0
      ? currentCampaign.participants.length
      : typeof currentCampaign?._count?.participants === 'number'
      ? currentCampaign._count.participants
      : 1;

  const remainingSlots = Math.max(0, targetSlots - filledSlots);

  const canStart = participant.status === 'CONFIRMED' &&
    ['OPEN', 'FILLING', 'PAUSED', 'ACTIVE'].includes(currentCampaign?.status);

  const sourceCurrency = participant?.agreedCurrency || currentCampaign?.budgetCurrency || 'USD';
  const rawAgreedAmount = Number(participant?.agreedAmount ?? 0);

  const handleOpenProfile = () => {
    if (!onViewProfile) return;
    onViewProfile({
      id: profile.id || participant.influencerProfileId,
      userId: profile.userId,
      name: displayName,
      handle: cleanHandle,
      avatarUrl: avatarUrl || '',
      category: profile.niches?.[0] || 'Content Creator',
      categories: profile.niches || ['Content Creator'],
      reach: profile.totalFollowers || '10K+',
      engRate: `${profile.averageEngagementRate || 4.5}%`,
      location: profile.location || 'Global',
      platforms: ['Instagram'],
      tier: 'Micro',
      verified: true,
    });
  };

  const handleFinalize = async () => {
    try {
      setIsFinalizing(true);
      await DeliverableService.completeParticipant(participant.id);
      onRefresh();
    } catch (err: any) {
      alert(err?.message || 'Could not complete collaboration');
    } finally {
      setIsFinalizing(false);
    }
  };

  const startCampaign = async () => {
    if (!campaignId || isStarting) return;
    setIsStarting(true);
    try {
      const updated = await CampaignService.startCampaign(campaignId);
      setLiveCampaign(updated);
      setIsConfirmModalOpen(false);
      onRefresh();
    } catch (error) {
      toastError(error instanceof Error ? error.message : 'Could not start the campaign');
      void funding.refetch();
    } finally {
      setIsStarting(false);
    }
  };

  const proceed = () => {
    const quote = funding.data;
    if (!quote || funding.isFetching || !quote.participantCount) return;
    if (quote.shortfallAmount > 0) {
      setCheckoutQuote(quote);
      setIsConfirmModalOpen(false);
      setIsPaymentModalOpen(true);
      return;
    }
    void startCampaign();
  };

  const handlePaymentSuccess = () => {
    setIsPaymentModalOpen(false);
    setIsConfirmModalOpen(true);
    void funding.refetch();
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Top Header & Breadcrumbs */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <button
          onClick={onBack}
          type="button"
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-400 hover:text-white light:text-slate-600 light:hover:text-slate-900 transition-colors cursor-pointer group"
        >
          <ArrowLeft className="w-4 h-4 text-purple-400 group-hover:-translate-x-0.5 transition-transform" />
          <span>Back to Collaborations</span>
        </button>

        <div className="flex items-center gap-2 text-xs text-slate-400 light:text-slate-600">
          <span className="truncate max-w-[200px] text-purple-300 light:text-purple-700 font-semibold">
            {currentCampaign?.title || 'Campaign'}
          </span>
          <span>/</span>
          <span className="text-white light:text-slate-900 font-bold">{displayName}</span>
        </div>
      </div>

      {/* Collaboration Overview Banner */}
      <ManageDeliverableOverviewCard
        participant={participant}
        campaign={currentCampaign}
        displayName={displayName}
        avatarUrl={avatarUrl}
        isCompleted={isCompleted}
        isAllDone={isAllDone}
        completedCount={completedCount}
        deliverables={deliverables}
        isFinalizing={isFinalizing}
        onOpenProfile={handleOpenProfile}
        onFinalize={handleFinalize}
      />

      {/* Deliverables Pipeline Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5">
            <h3 className="text-lg sm:text-xl font-black text-white light:text-slate-900 tracking-tight">
              Deliverables Pipeline
            </h3>
            <span className="px-2.5 py-0.5 rounded-full bg-purple-500/10 text-purple-300 light:bg-purple-100 light:text-purple-800 text-xs sm:text-sm font-black border border-purple-500/25 light:border-purple-200">
              {deliverables.length}
            </span>
          </div>
          <span className="text-xs sm:text-sm text-slate-400 light:text-slate-500">
            Review drafts, request revisions, and verify live publications
          </span>
        </div>

        {/* If campaign has not started (e.g. slots not filled or waiting for escrow launch) */}
        {canStart ? (
          <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl bg-slate-950/60 light:bg-white border border-purple-500/20 light:border-slate-200/80 hover:border-purple-500/40 light:hover:border-purple-300 backdrop-blur-2xl shadow-xl shadow-purple-950/20 light:shadow-sm transition-all duration-300 flex flex-col sm:flex-row items-center justify-between gap-6 group">
            <div className="absolute inset-0 rounded-3xl overflow-hidden pointer-events-none light:opacity-30">
              <div className="absolute -top-16 -left-16 w-56 h-56 bg-purple-600/10 rounded-full blur-2xl group-hover:bg-purple-600/20 transition-all duration-500" />
              <div className="absolute -bottom-16 -right-16 w-48 h-48 bg-indigo-600/10 rounded-full blur-2xl group-hover:bg-indigo-600/15 transition-all duration-500" />
            </div>

            <div className="space-y-2 text-center sm:text-left relative z-10 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/10 light:bg-purple-50 border border-purple-500/20 light:border-purple-200 text-purple-300 light:text-purple-700 text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5 text-purple-300 light:text-purple-600 animate-pulse" />
                <span>Campaign Pre-Activation Phase</span>
              </div>
              <h4 className="text-lg sm:text-xl font-black text-white light:text-slate-900 tracking-tight">
                {filledSlots} out of {targetSlots} slots filled
                {remainingSlots > 0 ? (
                  <span className="text-purple-300 light:text-purple-700 font-semibold">
                    {' '}· {remainingSlots} remaining to start campaign
                  </span>
                ) : (
                  <span className="text-emerald-400 light:text-emerald-600 font-semibold"> · All slots filled!</span>
                )}
              </h4>
              <p className="text-xs sm:text-sm text-slate-400 light:text-slate-600 leading-relaxed">
                Review funding before starting work with your confirmed creators. You can continue recruiting for the remaining slots.
              </p>
            </div>

            <div className="relative z-10 shrink-0">
              <button
                type="button"
                onClick={() => setIsConfirmModalOpen(true)}
                className="px-6 py-3 rounded-2xl text-xs sm:text-sm font-black text-white keep-white bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-600 hover:from-purple-500 hover:via-indigo-500 hover:to-purple-500 shadow-xl shadow-purple-950/60 hover:scale-[1.03] active:scale-[0.98] transition-all flex items-center gap-2.5 cursor-pointer ring-2 ring-purple-400/40"
              >
                <Sparkles className="w-4 h-4 text-purple-200 keep-white" />
                <span className="keep-white text-white">Start Campaign</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start pt-3">
            {/* Left: Deliverables Review Cards (Shorter Width) */}
            <div className="lg:col-span-7 xl:col-span-7 flex flex-col gap-12 sm:gap-14 pt-3">
              {deliverables.length === 0 ? (
                <div className="p-12 rounded-3xl bg-slate-950/50 border border-dashed border-white/10 text-center space-y-2">
                  <Layers className="w-8 h-8 text-slate-600 mx-auto" />
                  <h4 className="text-sm font-bold text-slate-300">No deliverables assigned yet</h4>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    Deliverables configured in the campaign brief will appear here once instantiated.
                  </p>
                </div>
              ) : (
                deliverables.map((del: any) => (
                  <DeliverableReviewCard key={del.id} deliverable={del} onRefresh={onRefresh} />
                ))
              )}
            </div>

            {/* Right: Vertical Box with Escrow Details & Need Clarification (Wider) */}
            <aside className="lg:col-span-5 xl:col-span-5 space-y-5 lg:sticky lg:top-6">
              <WorkspacePaymentEscrowCard
                agreedAmount={rawAgreedAmount}
                agreedCurrency={sourceCurrency}
                allocationStatus={paymentDetails.data?.allocationStatus ?? participant.allocationStatus}
                payouts={paymentDetails.data?.payouts ?? participant.payouts}
              />
              {campaignId && isCompleted && isAllDone && rawAgreedAmount > 0 &&
                (paymentDetails.data?.allocationStatus ?? participant.allocationStatus) !== 'RELEASED' && (
                  <CompletedCollaborationPayment
                    participantId={participant.id}
                    campaignId={campaignId}
                    campaignTitle={currentCampaign?.title}
                    onRefresh={() => { void paymentDetails.refetch(); onRefresh(); }}
                  />
              )}
              <WorkspaceNeedClarificationCard
                campaign={currentCampaign}
                participantCampaignId={participant?.campaignId}
                recipientUserId={profile.userId || participant.influencerProfileId}
                recipientName={displayName}
                recipientRole="Creator"
              />
            </aside>
          </div>
        )}
      </div>

      {/* Confirmation Modal before starting campaign */}
      <StartCampaignConfirmationModal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        campaign={currentCampaign}
        quote={funding.data}
        loading={funding.isFetching || isStarting}
        errorMessage={funding.error instanceof Error ? funding.error.message : undefined}
        onRetry={() => void funding.refetch()}
        filledSlots={filledSlots}
        totalSlots={targetSlots}
        onProceedToEscrow={proceed}
      />

      {/* Custom Payment / Escrow Deposit Modal */}
      <BrandDepositFundsModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        campaignId={currentCampaign?.id || campaignId}
        campaignTitle={currentCampaign?.title}
        initialAmount={checkoutQuote ? Math.max(1, checkoutQuote.shortfallAmount) : undefined}
        creatorCount={checkoutQuote?.participantCount}
        onSuccess={handlePaymentSuccess}
      />
    </div>
  );
}


