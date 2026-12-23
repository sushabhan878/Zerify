'use client';

import { useReadRefresh } from '@/hooks/useReadRefresh';

import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import DealsKpiBanner from './deals/DealsKpiBanner';
import DealsFilterBar, { DealsTabFilter } from './deals/DealsFilterBar';
import DealCard from './deals/DealCard';
import DealDetailModal from './deals/DealDetailModal';
import DealsLoadingSkeleton from './deals/DealsLoadingSkeleton';
import { DealItem, mapParticipantToDealItem } from './deals/deal-types';
import { CampaignService } from '@/services/campaign.service';
import { useCurrency } from '@/context/CurrencyContext';

export default function ActiveDealsSection() {
  const router = useRouter();
  const { convert } = useCurrency();
  const [deals, setDeals] = useState<DealItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isTabSwitching, setIsTabSwitching] = useState(false);
  const [activeTab, setActiveTab] = useState<DealsTabFilter>('ACTIVE');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCampaignId, setSelectedCampaignId] = useState('ALL');
  const [sortBy, setSortBy] = useState('newest');

  // Modals state
  const [selectedDealForDetails, setSelectedDealForDetails] = useState<DealItem | null>(null);
  const [campaignsList, setCampaignsList] = useState<{ id: string; title: string }[]>([]);

  // Fetch real deals and campaigns across all campaigns running by the brand
  const loadDealsAndCampaigns = useCallback(async () => {
    setIsLoading(true);
    try {
      // Run both brand deals and brand campaigns fetch in parallel
      const [rawDealsResult, campaignsResult] = await Promise.allSettled([
        CampaignService.getBrandDeals(),
        CampaignService.getBrandCampaigns(),
      ]);

      let allMappedDeals: DealItem[] = [];

      // 1. Process /brand/deals if returned
      if (rawDealsResult.status === 'fulfilled' && Array.isArray(rawDealsResult.value)) {
        allMappedDeals = rawDealsResult.value.map(mapParticipantToDealItem);
      }

      // 2. Process /campaigns to populate filter dropdown & aggregate any embedded participants
      if (campaignsResult.status === 'fulfilled' && Array.isArray(campaignsResult.value)) {
        const camps = campaignsResult.value;
        setCampaignsList(camps.map((c) => ({ id: c.id, title: c.title })));

        // If /brand/deals was empty, extract embedded participants from campaigns
        if (allMappedDeals.length === 0) {
          const extractedDeals: DealItem[] = [];
          for (const camp of camps) {
            const participants = (camp as any).participants;
            if (Array.isArray(participants) && participants.length > 0) {
              for (const p of participants) {
                extractedDeals.push(
                  mapParticipantToDealItem({
                    ...p,
                    campaign: p.campaign || { id: camp.id, title: camp.title, status: camp.status },
                  })
                );
              }
            }
          }
          if (extractedDeals.length > 0) {
            allMappedDeals = extractedDeals;
          }
        }
      }

      // If deals were found, save them; otherwise fallback to empty list
      setDeals(allMappedDeals);
    } catch (err) {
      console.error('Failed to load active brand deals:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useReadRefresh('campaigns', () => loadDealsAndCampaigns());

  useEffect(() => {
    loadDealsAndCampaigns();
  }, [loadDealsAndCampaigns]);

  const handleManageDeliverables = (deal: DealItem) => {
    router.push(`/dashboard/campaigns/${deal.campaignId}?tab=participants&collabId=${deal.id}`);
  };

  const handleTabChange = (tab: DealsTabFilter) => {
    setActiveTab(tab);
    setIsTabSwitching(true);
    setTimeout(() => setIsTabSwitching(false), 240);
  };

  const handleCampaignChange = (campaignId: string) => {
    setSelectedCampaignId(campaignId);
    setIsTabSwitching(true);
    setTimeout(() => setIsTabSwitching(false), 240);
  };

  // Tab counts
  const tabCounts = useMemo(() => ({
    ACTIVE: deals.filter((d) => d.status === 'ACTIVE').length,
    COMPLETED: deals.filter((d) => d.status === 'COMPLETED').length,
    CANCELLED: deals.filter((d) => d.status === 'CANCELLED').length,
    ALL: deals.length,
  }), [deals]);

  // Filtered & Sorted Deals
  const filteredDeals = useMemo(() => {
    return deals
      .filter((deal) => {
        // Tab filter
        if (activeTab !== 'ALL' && deal.status !== activeTab) return false;

        // Campaign filter
        if (selectedCampaignId !== 'ALL' && deal.campaignId !== selectedCampaignId) return false;

        // Search query
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchName = deal.creator.name.toLowerCase().includes(q);
          const matchHandle = deal.creator.handle.toLowerCase().includes(q);
          const matchCampaign = deal.campaignTitle.toLowerCase().includes(q);
          const matchId = deal.dealNumber.toLowerCase().includes(q);
          if (!matchName && !matchHandle && !matchCampaign && !matchId) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'highest_amount') {
          const amtA = convert(a.agreedAmount, a.agreedCurrency);
          const amtB = convert(b.agreedAmount, b.agreedCurrency);
          return amtB - amtA;
        }
        return 0; // Default newest
      });
  }, [deals, activeTab, selectedCampaignId, searchQuery, sortBy, convert]);

  return (
    <div className="space-y-6">
      {/* Toast Notification */}



      {/* KPI Stats Banner */}
      <DealsKpiBanner deals={deals} />

      {/* Switchable Tabs & Filter Bar */}
      <DealsFilterBar
        activeTab={activeTab}
        onTabChange={handleTabChange}
        tabCounts={tabCounts}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        campaignsList={campaignsList}
        selectedCampaignId={selectedCampaignId}
        onCampaignChange={handleCampaignChange}
        sortBy={sortBy}
        onSortByChange={setSortBy}
      />

      {/* Deals List */}
      {isLoading || isTabSwitching ? (
        <DealsLoadingSkeleton count={4} />
      ) : filteredDeals.length > 0 ? (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-8 pt-4">
          {filteredDeals.map((deal) => (
            <DealCard
              key={deal.id}
              deal={deal}
              onViewDetails={setSelectedDealForDetails}
              onManageDeliverables={handleManageDeliverables}
            />
          ))}
        </div>
      ) : (
        <div className="py-14 sm:py-20 text-center">
          <p className="text-xs sm:text-sm font-medium text-slate-400 tracking-wide">
            {searchQuery
              ? `No deals matching "${searchQuery}"`
              : activeTab === 'ACTIVE'
              ? 'No Active Deals found'
              : activeTab === 'COMPLETED'
              ? 'No Completed Deals found'
              : activeTab === 'CANCELLED'
              ? 'No Cancelled Deals found'
              : 'No Deals found'}
          </p>
        </div>
      )}

      {/* Modals */}
      <DealDetailModal
        deal={selectedDealForDetails}
        onClose={() => setSelectedDealForDetails(null)}
        onManageDeliverables={handleManageDeliverables}
      />
    </div>
  );
}
