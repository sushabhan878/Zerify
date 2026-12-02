'use client';

import { useReadRefresh } from '@/hooks/useReadRefresh';

import React, { useState, useEffect, useMemo } from 'react';
import { Users } from 'lucide-react';
import { CampaignApplicationItem, ApplicationService } from '@/services/application.service';
import { CampaignItem, CampaignService } from '@/services/campaign.service';
import { CreatorItem } from './find-influencers/CreatorCard';
import { mapApplicationToCreator } from './campaigns/mapApplicationToCreator';

import ShortlistKpiBanner from './shortlists/ShortlistKpiBanner';
import ShortlistFilterBar, { ShortlistFiltersState } from './shortlists/ShortlistFilterBar';
import ShortlistApplicantCard from './shortlists/ShortlistApplicantCard';
import CreatorPagination from './find-influencers/CreatorPagination';
import CreatorProfileFullView from './find-influencers/CreatorProfileFullView';
import SendOfferModal from './campaigns/SendOfferModal';
import ApplicantDetailModal from './campaigns/ApplicantDetailModal';
import LottieLoader from '@/components/ui/LottieLoader';
import { useCurrency } from '@/context/CurrencyContext';
import { convertCurrency } from '@/utils/currency';

const INITIAL_FILTERS: ShortlistFiltersState = {
  campaignId: 'ALL',
  category: 'All Categories',
  platform: 'All Platforms',
  creatorTier: 'All Tiers',
  rateRange: 'Any Rate',
  minMatchScore: 0,
  minEngagementRate: 0,
  status: 'ALL',
};

export default function ShortlistsSection() {
  const { convert } = useCurrency();
  const [applications, setApplications] = useState<CampaignApplicationItem[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState<ShortlistFiltersState>(INITIAL_FILTERS);
  const [sortBy, setSortBy] = useState('matchScore');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Modals state
  const [selectedAppForOffer, setSelectedAppForOffer] = useState<CampaignApplicationItem | null>(null);
  const [selectedAppForDetail, setSelectedAppForDetail] = useState<CampaignApplicationItem | null>(null);
  const [selectedCreatorForProfile, setSelectedCreatorForProfile] = useState<CreatorItem | null>(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(8);

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [appsData, campsData] = await Promise.all([
        ApplicationService.getBrandApplications(),
        CampaignService.getBrandCampaigns(),
      ]);

      // Filter only candidates relevant for shortlists (SHORTLISTED, OFFER_SENT, OFFER_ACCEPTED, or non-rejected)
      const shortlistedPool = (appsData || []).filter(
        (a) =>
          a.status === 'SHORTLISTED' ||
          a.status === 'OFFER_SENT' ||
          a.status === 'OFFER_ACCEPTED' ||
          Boolean(a.offers && a.offers.length > 0),
      );

      setApplications(shortlistedPool);
      setCampaigns(campsData || []);
    } catch (err: any) {
      console.error('Failed to load shortlisted applications', err);
      setError(err?.message || 'Failed to load shortlisted applications');
    } finally {
      setIsLoading(false);
    }
  };

  useReadRefresh('campaigns', () => loadData());

  useEffect(() => {
    loadData();
  }, []);

  const handleFilterChange = (key: keyof ShortlistFiltersState, val: any) => {
    setFilters((prev) => ({ ...prev, [key]: val }));
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setFilters(INITIAL_FILTERS);
    setCurrentPage(1);
  };


  const handleRejectApplication = async (appId: string) => {
    try {
      await ApplicationService.rejectApplication(appId);
      loadData();
    } catch (err) {
      console.error('Failed to reject candidate', err);
    }
  };

  const handleShortlistApplication = async (appId: string) => {
    try {
      await ApplicationService.shortlistApplication(appId);
      loadData();
    } catch (err) {
      console.error('Failed to shortlist candidate', err);
    }
  };

  // Campaign count map
  const campaignCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    applications.forEach((app) => {
      const cId = app.campaignId || app.campaign?.id;
      if (cId) {
        counts[cId] = (counts[cId] || 0) + 1;
      }
    });
    return counts;
  }, [applications]);

  // Set of influencer IDs who have accepted offers or worked with this brand previously
  const pastCollaboratorIds = useMemo(() => {
    const set = new Set<string>();
    applications.forEach((app) => {
      if (
        app.status === 'OFFER_ACCEPTED' ||
        app.hasWorkedWithBrand ||
        app.offers?.some((o: any) => o.status === 'ACCEPTED')
      ) {
        if (app.influencerProfileId) set.add(app.influencerProfileId);
        if (app.influencerProfile?.id) set.add(app.influencerProfile.id);
        if (app.influencerProfile?.userId) set.add(app.influencerProfile.userId);
      }
    });
    return set;
  }, [applications]);

  // Filtered applications
  const filteredApplications = useMemo(() => {
    return applications.filter((app) => {
      const creator = mapApplicationToCreator(app);
      const campTitle = app.campaign?.title || '';
      const cId = app.campaignId || app.campaign?.id;

      // 1. Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = creator.name.toLowerCase().includes(q);
        const matchesHandle = creator.handle.toLowerCase().includes(q);
        const matchesBio = creator.bio.toLowerCase().includes(q);
        const matchesCamp = campTitle.toLowerCase().includes(q);
        const matchesMsg = (app.applicationMessage || '').toLowerCase().includes(q);
        if (!matchesName && !matchesHandle && !matchesBio && !matchesCamp && !matchesMsg) {
          return false;
        }
      }

      // 2. Campaign Filter
      if (filters.campaignId !== 'ALL' && cId !== filters.campaignId) {
        return false;
      }

      // 3. Status Filter
      if (filters.status !== 'ALL') {
        if (filters.status === 'SHORTLISTED') {
          if (app.status !== 'SHORTLISTED' && app.status !== 'UNDER_REVIEW') return false;
        } else if (filters.status === 'OFFER_SENT') {
          if (app.status !== 'OFFER_SENT' && (!app.offers || app.offers.length === 0)) return false;
        } else if (filters.status === 'OFFER_ACCEPTED') {
          if (app.status !== 'OFFER_ACCEPTED') return false;
        }
      }

      // 4. Category Filter
      if (filters.category !== 'All Categories') {
        const cat = filters.category.toLowerCase();
        const matchesCat =
          creator.category.toLowerCase().includes(cat) ||
          (creator.categories && creator.categories.some((c) => c.toLowerCase().includes(cat)));
        if (!matchesCat) return false;
      }

      // 5. Platform Filter
      if (filters.platform !== 'All Platforms') {
        const plat = filters.platform.toLowerCase();
        const hasPlat = creator.platforms && creator.platforms.some((p) => p.toLowerCase().includes(plat));
        if (!hasPlat) return false;
      }

      // 6. Creator Tier
      if (filters.creatorTier !== 'All Tiers') {
        const tier = filters.creatorTier.toLowerCase();
        if (!creator.creatorTier.toLowerCase().includes(tier.split(' ')[0])) {
          return false;
        }
      }

      // 7. Rate Range
      if (filters.rateRange !== 'Any Rate') {
        const rawAmt = app.proposedAmount || creator.startingRate || 0;
        const curr = app.proposedCurrency || (app as any).influencerProfile?.currency || 'USD';
        const numAmt = typeof rawAmt === 'number' ? rawAmt : parseFloat(String(rawAmt).replace(/[^0-9.]/g, '')) || 0;
        const amt = convertCurrency(numAmt, curr, 'USD');
        if (filters.rateRange === 'Under $250' && amt > 250) return false;
        if (filters.rateRange === '$250 - $500' && (amt < 250 || amt > 500)) return false;
        if (filters.rateRange === '$500 - $1K' && (amt < 500 || amt > 1000)) return false;
        if (filters.rateRange === '$1K - $2.5K' && (amt < 1000 || amt > 2500)) return false;
        if (filters.rateRange === '$2.5K+' && amt < 2500) return false;
      }

      // 8. Match Score
      if (filters.minMatchScore > 0) {
        const score = app.matchSnapshot?.score || 90;
        if (score < filters.minMatchScore) return false;
      }

      return true;
    });
  }, [applications, searchQuery, filters]);

  // Sorted applications
  const sortedApplications = useMemo(() => {
    return [...filteredApplications].sort((a, b) => {
      const cA = mapApplicationToCreator(a);
      const cB = mapApplicationToCreator(b);

      if (sortBy === 'matchScore') {
        const scoreA = a.matchSnapshot?.score || 90;
        const scoreB = b.matchSnapshot?.score || 90;
        return scoreB - scoreA;
      }
      if (sortBy === 'followers') {
        return cB.reachNumber - cA.reachNumber;
      }
      if (sortBy === 'engagement') {
        return cB.engRateNumber - cA.engRateNumber;
      }
      if (sortBy === 'priceLow') {
        const rawA = a.proposedAmount || cA.startingRate || 0;
        const rawB = b.proposedAmount || cB.startingRate || 0;
        const currA = a.proposedCurrency || (a as any).influencerProfile?.currency || 'USD';
        const currB = b.proposedCurrency || (b as any).influencerProfile?.currency || 'USD';
        const pA = typeof rawA === 'number' ? rawA : parseFloat(String(rawA).replace(/[^0-9.]/g, '')) || 0;
        const pB = typeof rawB === 'number' ? rawB : parseFloat(String(rawB).replace(/[^0-9.]/g, '')) || 0;
        const convA = convert ? convert(pA, currA) : pA;
        const convB = convert ? convert(pB, currB) : pB;
        return convA - convB;
      }
      if (sortBy === 'priceHigh') {
        const rawA = a.proposedAmount || cA.startingRate || 0;
        const rawB = b.proposedAmount || cB.startingRate || 0;
        const currA = a.proposedCurrency || (a as any).influencerProfile?.currency || 'USD';
        const currB = b.proposedCurrency || (b as any).influencerProfile?.currency || 'USD';
        const pA = typeof rawA === 'number' ? rawA : parseFloat(String(rawA).replace(/[^0-9.]/g, '')) || 0;
        const pB = typeof rawB === 'number' ? rawB : parseFloat(String(rawB).replace(/[^0-9.]/g, '')) || 0;
        const convA = convert ? convert(pA, currA) : pA;
        const convB = convert ? convert(pB, currB) : pB;
        return convB - convA;
      }
      if (sortBy === 'recent') {
        return new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime();
      }
      return 0;
    });
  }, [filteredApplications, sortBy, convert]);

  // Paginated applications
  const totalPages = Math.ceil(sortedApplications.length / pageSize) || 1;
  const paginatedApplications = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedApplications.slice(start, start + pageSize);
  }, [sortedApplications, currentPage, pageSize]);


  if (isLoading) {
    return (
      <div className="min-h-[500px] flex items-center justify-center p-12">
        <LottieLoader size={200} message="Loading shortlisted creators across your campaigns..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-[400px] flex flex-col items-center justify-center p-12 text-center space-y-4">
        <div className="p-8 rounded-3xl bg-rose-950/20 border border-rose-500/20 max-w-md space-y-4">
          <p className="text-sm font-bold text-rose-300">{error}</p>
          <button
            type="button"
            onClick={loadData}
            className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-bold text-white transition-colors"
          >
            Retry Loading
          </button>
        </div>
      </div>
    );
  }

  if (selectedCreatorForProfile) {
    return (
      <CreatorProfileFullView
        creator={selectedCreatorForProfile}
        onBack={() => setSelectedCreatorForProfile(null)}
        onToggleBookmark={() => {}}
        onInvite={(creator) => {
          const matchingApp = applications.find(
            (a) => a.influencerProfileId === creator.id || a.influencerProfile?.id === creator.id,
          );
          if (matchingApp) {
            setSelectedAppForOffer(matchingApp);
          }
        }}
      />
    );
  }

  return (
    <div className="space-y-6 pb-20">
      {/* Top KPI Banner */}
      <ShortlistKpiBanner
        applications={applications}
        campaignsCount={Object.keys(campaignCounts).length}
      />

      {/* Filter and Search Suite */}
      <ShortlistFilterBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        filters={filters}
        onFilterChange={handleFilterChange}
        onResetFilters={handleResetFilters}
        campaigns={campaigns}
        campaignCounts={campaignCounts}
        sortBy={sortBy}
        onSortChange={setSortBy}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        totalFiltered={filteredApplications.length}
      />

      {/* Main Content Area */}
      {paginatedApplications.length > 0 ? (
        <div
          className={
            viewMode === 'grid'
              ? 'grid grid-cols-1 xl:grid-cols-2 gap-8 pt-4'
              : 'space-y-4 pt-1'
          }
        >
          {paginatedApplications.map((app) => {
            const isPastCollaborator = Boolean(
              app.hasWorkedWithBrand ||
              pastCollaboratorIds.has(app.influencerProfileId) ||
              pastCollaboratorIds.has(app.influencerProfile?.id) ||
              app.status === 'OFFER_ACCEPTED' ||
              app.offers?.some((o: any) => o.status === 'ACCEPTED'),
            );
            return (
              <ShortlistApplicantCard
                key={app.id}
                application={app}
                hasWorkedWithBrand={isPastCollaborator}
                viewMode={viewMode}
                onViewDetails={(a) => setSelectedAppForDetail(a)}
                onViewProfile={(creator) => setSelectedCreatorForProfile(creator)}
                onSendOffer={(a) => setSelectedAppForOffer(a)}
                onReject={handleRejectApplication}
                onFilterByCampaign={(cId) => handleFilterChange('campaignId', cId)}
              />
            );
          })}
        </div>
      ) : (
        <div className="p-12 text-center rounded-3xl bg-slate-900/40 light:bg-white border border-purple-500/15 light:border-slate-200/80 backdrop-blur-xl space-y-4 light:shadow-sm">
          <div className="w-16 h-16 rounded-2xl bg-purple-500/10 border border-purple-500/20 text-purple-400 light:bg-purple-50 light:border-purple-200 light:text-purple-600 mx-auto flex items-center justify-center">
            <Users className="w-8 h-8 opacity-75" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h3 className="text-base font-extrabold text-white light:text-slate-900">No shortlisted candidates found</h3>
            <p className="text-xs text-slate-400 light:text-slate-500">
              {applications.length === 0
                ? 'When you shortlist creators from campaign applicant pitches or discover candidates, they will appear here.'
                : 'No shortlisted candidates match your current search and filter criteria. Try resetting filters.'}
            </p>
          </div>
          {applications.length > 0 && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-xs font-bold text-white keep-white transition-all cursor-pointer shadow-md shadow-purple-950/40"
            >
              Reset Filters
            </button>
          )}
        </div>
      )}

      {/* Pagination */}
      {sortedApplications.length > pageSize && (
        <CreatorPagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
          totalItems={sortedApplications.length}
        />
      )}

      {/* Send / Change Offer Modal */}
      {selectedAppForOffer && (
        <SendOfferModal
          application={selectedAppForOffer}
          onClose={() => setSelectedAppForOffer(null)}
          onSuccess={() => {
            setSelectedAppForOffer(null);
            loadData();
          }}
          onViewProfile={(creator) => {
            setSelectedAppForOffer(null);
            setSelectedCreatorForProfile(creator);
          }}
        />
      )}

      {/* Applicant Full Pitch Detail Modal */}
      {selectedAppForDetail && (
        <ApplicantDetailModal
          application={selectedAppForDetail}
          onClose={() => setSelectedAppForDetail(null)}
          onViewProfile={(creator) => {
            setSelectedAppForDetail(null);
            setSelectedCreatorForProfile(creator);
          }}
          onSendOffer={(app) => {
            setSelectedAppForDetail(null);
            setSelectedAppForOffer(app);
          }}
          onShortlist={handleShortlistApplication}
          onReject={handleRejectApplication}
        />
      )}
    </div>
  );
}
