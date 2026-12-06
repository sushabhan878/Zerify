'use client';

import { browserSessionScope, clearLegacyCredentials } from '@/lib/browser-session';
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useApiQuery } from '@/hooks/useApiQuery';
import { clearProfileCache } from '@/lib/profile-cache';
import { resetReadCache } from '@/lib/query-cache';

export interface DashboardContextType {
  user: any;
  userRole: 'BRAND' | 'INFLUENCER';
  userName: string;
  userEmail: string;
  userHandle: string;
  companyName: string;
  effectiveAvatarUrl?: string;
  effectiveIndustry?: string;
  brandProfile: any;
  influencerProfile: any;
  completionPercentage: number;
  loading: boolean;
  handleLogout: () => void;
  // Sidebar state
  sidebarWidth: number;
  setSidebarWidth: (width: number) => void;
  isResizing: boolean;
  startResizing: (e: React.MouseEvent) => void;
  isMobileMenuOpen: boolean;
  setIsMobileMenuOpen: (open: boolean) => void;
}

const DashboardContext = createContext<DashboardContextType | null>(null);

export function DashboardProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Dynamic Sidebar Resizing State
  const [sidebarWidth, setSidebarWidth] = useState<number>(288);
  const [isResizing, setIsResizing] = useState<boolean>(false);

  const startResizing = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;
      const newWidth = Math.min(Math.max(e.clientX, 200), 450);
      setSidebarWidth(newWidth);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    if (isResizing) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing]);

  const handleLogout = useCallback(async () => {
    try {
      const response = await fetch('/api/backend/auth/logout', { method: 'POST' });
      if (!response.ok) throw new Error('Logout failed');
    } catch {
      window.alert('Sign-out failed. Please try again.');
      return;
    }
    resetReadCache();
    clearProfileCache();
    clearLegacyCredentials();
    localStorage.removeItem('zerify_user');
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('zerify_') && (key.includes('cache') || key.includes('beneficiary') || key.includes('saved_upi'))) localStorage.removeItem(key);
    }
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith('zerify_')) sessionStorage.removeItem(key);
    }
    setUser(null);
    setBrandProfile(null);
    setInfluencerProfile(null);
    window.dispatchEvent(new Event('zerify_auth_change'));
    router.push('/login');
  }, [router]);

  // Brand & Influencer Profile State
  const [brandProfile, setBrandProfile] = useState<any>(null);
  const [influencerProfile, setInfluencerProfile] = useState<any>(null);

  useEffect(() => {
    let active = true;
    let latestRequest = 0;
    const loadUser = async () => {
      const request = ++latestRequest;
      clearLegacyCredentials();
      if (!browserSessionScope()) {
        if (active) {
          setUser(null);
          setLoading(false);
          router.push('/login');
        }
        return;
      }
      try {
        const response = await fetch('/api/backend/auth/me', { cache: 'no-store' });
        if (!active || request !== latestRequest) return;
        if (response.status === 401) {
          await handleLogout();
          return;
        }
        if (!response.ok) throw new Error('Unable to verify session');
        const user = await response.json();
        if (!active || request !== latestRequest) return;
        const { id, name, email, role, avatar } = user;
        localStorage.setItem('zerify_user', JSON.stringify({ id, name, email, role, avatar }));
        setUser(user);
      } catch {
        if (active && request === latestRequest) setUser(null);
      } finally {
        if (active && request === latestRequest) setLoading(false);
      }
    };
    void loadUser();
    window.addEventListener('zerify_auth_change', loadUser);
    return () => {
      active = false;
      window.removeEventListener('zerify_auth_change', loadUser);
    };
  }, [router, handleLogout]);


  const profileRole = user?.role === 'BRAND' ? 'brand' : 'influencer';
  const summary = useApiQuery<any>(`/${profileRole}/profile/summary`, Boolean(user?.id));
  const refetchSummary = summary.refetch;

  useEffect(() => {
    setBrandProfile(profileRole === 'brand' ? summary.data ?? null : null);
    setInfluencerProfile(profileRole === 'influencer' ? summary.data ?? null : null);
    if (summary.data?.currency) {
      localStorage.setItem('zerify_preferred_currency', summary.data.currency);
      window.dispatchEvent(new Event('zerify_currency_change'));
    }
  }, [summary.data, profileRole, user?.id]);

  useEffect(() => {
    const refresh = () => { void refetchSummary(); };
    const event = `zerify_${profileRole}_profile_update`;
    window.addEventListener(event, refresh);
    window.addEventListener('zerify_session_expired', handleLogout);
    return () => {
      window.removeEventListener(event, refresh);
      window.removeEventListener('zerify_session_expired', handleLogout);
    };
  }, [profileRole, refetchSummary, handleLogout]);

  const userRole: 'BRAND' | 'INFLUENCER' = user?.role === 'BRAND' ? 'BRAND' : 'INFLUENCER';
  const userName = (userRole === 'BRAND' ? brandProfile?.displayName : influencerProfile?.displayName) || user?.name || user?.email?.split('@')[0] || 'User';
  const userHandle = influencerProfile?.handle || user?.handle || `@${userName.toLowerCase().replace(/\s+/g, '')}`;
  const companyName = brandProfile?.companyName || user?.companyName || user?.name || 'Enterprise Partner';

  const effectiveAvatarUrl =
    user?.role === 'BRAND'
      ? brandProfile?.logoUrl || brandProfile?.avatarUrl || user?.avatarUrl
      : influencerProfile?.avatarUrl || influencerProfile?.user?.avatarUrl || user?.avatarUrl;

  const effectiveIndustry =
    user?.role === 'BRAND'
      ? brandProfile?.industry || 'Tech & Consumer AI'
      : influencerProfile?.primaryNiche || influencerProfile?.niches?.[0] || 'Content Creator';

  const completionPercentage =
    user?.role === 'BRAND'
      ? brandProfile?.completionPercentage !== undefined
        ? brandProfile.completionPercentage
        : 65
      : influencerProfile?.completionPercentage !== undefined
      ? influencerProfile.completionPercentage
      : 75;

  return (
    <DashboardContext.Provider
      value={{
        user,
        userRole,
        userName,
        userEmail: user?.email || '',
        userHandle,
        companyName,
        effectiveAvatarUrl,
        effectiveIndustry,
        brandProfile,
        influencerProfile,
        completionPercentage,
        loading,
        handleLogout,
        sidebarWidth,
        setSidebarWidth,
        isResizing,
        startResizing,
        isMobileMenuOpen,
        setIsMobileMenuOpen,
      }}
    >
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard() {
  const context = useContext(DashboardContext);
  if (!context) {
    throw new Error('useDashboard must be used within a DashboardProvider');
  }
  return context;
}
