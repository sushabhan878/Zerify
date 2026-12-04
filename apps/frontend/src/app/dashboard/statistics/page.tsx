'use client';

import React from 'react';
import StatisticView from '@/components/dashboard/sub-views/StatisticView';
import ProfileCompletionBanner from '@/components/dashboard/subcomponents/ProfileCompletionBanner';
import OnboardingChecklist from '@/components/onboarding/OnboardingChecklist';
import { useDashboard } from '@/context/DashboardContext';
import { useRouter } from 'next/navigation';

export default function StatisticsPage() {
  const router = useRouter();
  const { completionPercentage } = useDashboard();

  return (
    <div className="space-y-4">
      <OnboardingChecklist compact />
      <ProfileCompletionBanner
        completionPercentage={completionPercentage}
        onCompleteProfile={() => router.push('/dashboard/settings')}
      />
      <StatisticView />
    </div>
  );
}
