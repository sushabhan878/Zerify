'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import CampaignDetailView from '@/components/dashboard/influencer-views/campaign-discovery/CampaignDetailView';
import CampaignPitchModal from '@/components/dashboard/influencer-views/campaign-discovery/CampaignPitchModal';
import { CampaignItem } from '@/components/dashboard/influencer-views/campaign-discovery/CampaignCard';
import { mapDbCampaignToItem } from '@/components/dashboard/influencer-views/CampaignDiscoverySection';
import { CampaignService } from '@/services/campaign.service';
import { ApplicationService } from '@/services/application.service';
import { accountStorageKey } from '@/lib/query-cache';
import { slugify } from '@/utils/dashboardRoutes';
import { ArrowLeft, Megaphone } from 'lucide-react';
import LottieLoader from '@/components/ui/LottieLoader';
import { useCurrency } from '@/context/CurrencyContext';

export default function CampaignBriefPage() {
  const router = useRouter();
  const params = useParams();
  const idParam = typeof params?.id === 'string' ? decodeURIComponent(params.id).toLowerCase() : '';

  const { currency } = useCurrency();
  const [campaign, setCampaign] = useState<CampaignItem | null>(null);
  const [selectedCampaignForPitch, setSelectedCampaignForPitch] = useState<CampaignItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaved, setIsSaved] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadCampaign() {
      setIsLoading(true);
      setCampaign(null);
      try {
        const request = /^[0-9a-f-]{36}$/.test(idParam)
          ? CampaignService.getCampaignDetails(idParam)
          : CampaignService.discoverCampaigns({ search: idParam.replace(/-/g, ' '), limit: 50 })
            .then((result) => result.campaigns.find((item) => slugify(item.title) === idParam));
        const [result, applications] = await Promise.allSettled([request, ApplicationService.getMyApplications()]);
        if (!active || result.status !== 'fulfilled' || !result.value) return;
        const item = mapDbCampaignToItem(result.value, currency);
        const application = applications.status === 'fulfilled'
          ? applications.value.find((entry) => entry.campaignId === item.id && entry.status !== 'WITHDRAWN')
          : undefined;
        setCampaign(application ? { ...item, isApplied: true, applicationStatus: application.status } : item);
        try {
          const saved: string[] = JSON.parse(localStorage.getItem(accountStorageKey('zerify_saved_campaigns')) || '[]');
          setIsSaved(Array.isArray(saved) && saved.includes(item.id));
        } catch {
          setIsSaved(false);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void loadCampaign();
    return () => { active = false; };
  }, [idParam, currency]);

  const toggleSaved = () => {
    if (!campaign) return;
    try {
      const key = accountStorageKey('zerify_saved_campaigns');
      const saved = new Set<string>(JSON.parse(localStorage.getItem(key) ?? '[]'));
      if (saved.has(campaign.id)) saved.delete(campaign.id);
      else saved.add(campaign.id);
      localStorage.setItem(key, JSON.stringify(Array.from(saved)));
      setIsSaved(saved.has(campaign.id));
    } catch {
      setIsSaved(false);
    }
  };

  if (isLoading) {
    return (
      <div className="h-full min-h-[450px] flex items-center justify-center">
        <LottieLoader size={220} message="Loading campaign brief..." />
      </div>
    );
  }

  if (!campaign) {
    return (
      <div className="p-12 rounded-3xl bg-slate-900/60 border border-dashed border-white/10 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-purple-500/15 text-purple-300 flex items-center justify-center mx-auto">
          <Megaphone className="w-7 h-7" />
        </div>
        <h3 className="text-lg font-black text-white">Campaign Brief Not Found</h3>
        <p className="text-xs text-slate-400 max-w-sm mx-auto">
          The requested campaign brief could not be loaded from active sponsorships.
        </p>
        <button
          onClick={() => router.push('/dashboard/campaign-discovery')}
          type="button"
          className="px-4 py-2 rounded-xl bg-purple-600 text-xs font-bold text-white inline-flex items-center gap-1.5 shadow-md shadow-purple-950/40"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Discover Campaigns</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <CampaignDetailView
        campaign={campaign}
        isSaved={isSaved}
        onToggleSave={toggleSaved}
        onBack={() => router.push('/dashboard/campaign-discovery')}
        onApply={(c) => setSelectedCampaignForPitch(c)}
      />

      <CampaignPitchModal
        isOpen={Boolean(selectedCampaignForPitch)}
        onClose={() => setSelectedCampaignForPitch(null)}
        campaign={selectedCampaignForPitch}
        onSuccess={() => {
          setSelectedCampaignForPitch(null);
          setCampaign((current) => current ? { ...current, isApplied: true, applicationStatus: 'APPLIED' } : null);
        }}
      />
    </div>
  );
}
