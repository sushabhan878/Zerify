'use client';

import { cachedFetch as fetch } from '@/lib/cached-fetch';
import { readProfileCache, writeProfileCache } from '@/lib/profile-cache';
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Settings, Building2, Target, ShoppingBag, Users, CreditCard, Sparkles, Loader2, FileCheck } from 'lucide-react';
import BrandCompanyInfoTab from '../brand-settings/BrandCompanyInfoTab';
import BrandCampaignGoalsTab from '../brand-settings/BrandCampaignGoalsTab';
import BrandProductServicesTab from '../brand-settings/BrandProductServicesTab';
import BrandTargetInfluencersTab from '../brand-settings/BrandTargetInfluencersTab';
import BrandPaymentsEscrowTab from '../brand-settings/BrandPaymentsEscrowTab';
import GstVerificationManager from '../gst-verification/GstVerificationManager';

interface BrandSettingsSectionProps {
  userName?: string;
  userEmail?: string;
  userHandle?: string;
  companyName?: string;
  avatarUrl?: string;
  initialData?: any;
}

type BrandTabType = 'info' | 'goals' | 'products' | 'creators' | 'escrow' | 'gstin';

const BRAND_TAB_ORDER: BrandTabType[] = ['info', 'goals', 'products', 'creators', 'escrow', 'gstin'];

export default function BrandSettingsSection({
  companyName,
  initialData: suppliedProfile,
}: BrandSettingsSectionProps = {}) {
  // Display summaries are incomplete and must never replace editable settings.
  const initialData = suppliedProfile?.user ? suppliedProfile : null;
  const [activeTab, setActiveTab] = useState<BrandTabType>('info');
  const [direction, setDirection] = useState<number>(1);
  const [profileData, setProfileData] = useState<any>(() => {
    if (initialData) return initialData;
    if (typeof window !== 'undefined') {
      try {
        const stored = readProfileCache('brand');
        if (stored) return JSON.parse(stored);
      } catch (e) {}
    }
    return null;
  });
  const [loading, setLoading] = useState(() => {
    if (initialData) return false;
    return true;
  });
  const [completion, setCompletion] = useState(() => profileData?.completionPercentage ?? 65);
  const [hasFreshProfile, setHasFreshProfile] = useState(Boolean(initialData));
  const [loadError, setLoadError] = useState('');

  const fetchProfile = async (silent = false, signal?: AbortSignal) => {
    if (!silent) setLoading(true);
    setLoadError('');
    try {
      const token = localStorage.getItem('zerify_token');
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

      const res = await fetch(`${apiUrl}/brand/profile`, {
        signal,
        headers: {
          Authorization: token ? `Bearer ${token}` : '',
        },
      });

      if (!res.ok) throw new Error('Could not load your settings. Please try again.');
      if (res.ok) {
        const data = await res.json();
        setProfileData(data);
        setHasFreshProfile(true);
        if (data.completionPercentage !== undefined) {
          setCompletion(data.completionPercentage);
        }
        try {
          writeProfileCache('brand', JSON.stringify(data));
          window.dispatchEvent(new Event('zerify_brand_profile_update'));
        } catch (err) {}
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) setLoadError('Could not load your settings. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialData) {
      setProfileData(initialData);
      if (initialData.completionPercentage !== undefined) {
        setCompletion(initialData.completionPercentage);
      }
      setLoading(false);
      setHasFreshProfile(true);
    }
  }, [initialData]);

  useEffect(() => {
    const controller = new AbortController();
    const cached = typeof window !== 'undefined' ? readProfileCache('brand') : null;
    let hasCache = false;
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        setProfileData(parsed);
        if (parsed.completionPercentage !== undefined) {
          setCompletion(parsed.completionPercentage);
        }
        hasCache = true;
      } catch (e) {}
    }
    void fetchProfile(hasCache, controller.signal);
    return () => controller.abort();
  }, []);

  const tabs = [
    { id: 'info', label: 'Company Info', icon: Building2 },
    { id: 'goals', label: 'Campaign Goals', icon: Target },
    { id: 'products', label: 'Products & Services', icon: ShoppingBag },
    { id: 'creators', label: 'Target Influencers', icon: Users },
    { id: 'escrow', label: 'Payments & Escrow', icon: CreditCard },
    { id: 'gstin', label: 'Business & Tax (GSTIN)', icon: FileCheck },
  ];

  const changeTab = (newTab: BrandTabType) => {
    if (newTab === activeTab) return;
    const currentIndex = BRAND_TAB_ORDER.indexOf(activeTab);
    const newIndex = BRAND_TAB_ORDER.indexOf(newTab);
    setDirection(newIndex > currentIndex ? 1 : -1);
    setActiveTab(newTab);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleTabSave = (nextTabId?: BrandTabType) => {
    if (nextTabId) {
      changeTab(nextTabId);
    }
    // Background refresh without blocking UI
    setTimeout(() => {
      void fetchProfile(true);
    }, 50);
  };

  if (loading) {
    return (
      <div className="p-12 text-center text-slate-400 flex items-center justify-center gap-3">
        <Loader2 className="w-5 h-5 text-purple-400 animate-spin" />
        <span className="text-xs font-semibold">Loading Brand Profile Settings...</span>
      </div>
    );
  }

  if (!hasFreshProfile) {
    return (
      <div role="alert" className="p-8 rounded-xl border border-red-500/20 bg-red-500/5 text-sm text-slate-300 light:text-slate-700">
        <p>{loadError || 'Settings changed while loading. Please try again.'}</p>
        <button type="button" onClick={() => void fetchProfile()} className="mt-3 px-4 py-2 rounded-lg bg-purple-600 text-white hover:bg-purple-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 disabled:opacity-50">Retry</button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-white light:text-slate-900 flex items-center gap-2">
            <Settings className="w-5 h-5 text-purple-400 light:text-purple-600" />
            <span>Brand Enterprise Setup & Settings</span>
          </h2>
          <p className="text-xs text-slate-400 light:text-slate-500">
            Dedicated company portal for company details, campaign parameters, product catalogs & escrow billing
          </p>
        </div>

        <div className="flex items-center gap-2 bg-slate-900/70 light:bg-white px-3 py-1.5 rounded-lg border border-white/10 light:border-slate-200/80 shrink-0 shadow-sm">
          <Sparkles className="w-3.5 h-3.5 text-purple-400 light:text-purple-600 animate-pulse" />
          <span className="text-xs font-bold text-white light:text-slate-900">Brand Setup {completion}%</span>
        </div>
      </div>

      {/* Glassmorphic Tab Navigation Bar */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-900/70 border border-white/10 light:bg-white light:border-slate-200/80 backdrop-blur-xl overflow-x-auto no-scrollbar shadow-lg light:shadow-sm">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => changeTab(tab.id as BrandTabType)}
              type="button"
              className={`relative px-3.5 py-2 rounded-lg text-xs transition-all shrink-0 flex items-center gap-2 cursor-pointer ${
                isActive ? 'text-white font-bold light:text-purple-700' : 'text-slate-400/90 hover:text-white font-medium hover:bg-white/5 light:text-slate-600 light:hover:text-slate-900 light:hover:bg-slate-100'
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="activeBrandSettingsTabHighlight"
                  className="absolute inset-0 bg-gradient-to-r from-purple-600/30 via-indigo-600/20 to-pink-600/30 border border-purple-500/40 rounded-lg shadow-md light:bg-purple-50 light:border-purple-200 light:shadow-none"
                  transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                />
              )}
              <Icon className={`w-3.5 h-3.5 relative z-10 ${isActive ? 'text-purple-300 light:text-purple-600' : 'text-slate-400/80 light:text-slate-500'}`} />
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Sliding Animated Tab Content Panels */}
      <div className="relative min-h-[420px]">
        <AnimatePresence mode="popLayout" custom={direction}>
          <motion.div
            key={activeTab}
            custom={direction}
            initial={{ opacity: 0, x: direction * 30 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: direction * -30 }}
            transition={{ duration: 0.18, ease: [0.25, 1, 0.5, 1] }}
          >
            {activeTab === 'info' && (
              <BrandCompanyInfoTab
                initialData={profileData || { companyName }}
                onSaveSuccess={() => handleTabSave('goals')}
              />
            )}
            {activeTab === 'goals' && (
              <BrandCampaignGoalsTab
                initialData={profileData}
                onSaveSuccess={() => handleTabSave('products')}
              />
            )}
            {activeTab === 'products' && (
              <BrandProductServicesTab
                initialProducts={profileData?.products || []}
                onSaveSuccess={() => handleTabSave('creators')}
              />
            )}
            {activeTab === 'creators' && (
              <BrandTargetInfluencersTab
                initialData={profileData}
                onSaveSuccess={() => handleTabSave('escrow')}
              />
            )}
            {activeTab === 'escrow' && (
              <BrandPaymentsEscrowTab
                initialData={profileData}
                onSaveSuccess={() => handleTabSave()}
              />
            )}
            {activeTab === 'gstin' && (
              <div className="p-1">
                <GstVerificationManager />
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
