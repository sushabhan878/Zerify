import React, { useCallback, useRef, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@/contexts/useProfile';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import { ProfileService } from '@/services/profile.service';
import { Card, ErrorState, ProgressBar, Row, Screen, SkeletonCards, Tabs, Text, useConfirm } from '@/ui';
import { AppTab } from './AppTab';
import { BillingTab } from './BillingTab';
import { CompanyForm } from './CompanyForm';
import { CreatorProfileForm } from './CreatorProfileForm';
import { CreatorWorkForm } from './CreatorWorkForm';
import { GoalsForm } from './GoalsForm';
import { PayoutTab } from './PayoutTab';
import { ProductsTab } from './ProductsTab';
import { SocialTab } from './SocialTab';
import { TargetCreatorsForm } from './TargetCreatorsForm';

const CREATOR_TABS = [{ value: 'profile', label: 'Profile' }, { value: 'creator', label: 'Your work' }, { value: 'social', label: 'Social' }, { value: 'payouts', label: 'Payouts' }, { value: 'app', label: 'App' }];
const BRAND_TABS = [{ value: 'company', label: 'Company' }, { value: 'goals', label: 'Goals' }, { value: 'creators', label: 'Creators' }, { value: 'products', label: 'Products' }, { value: 'billing', label: 'Billing' }, { value: 'app', label: 'App' }];

export function SettingsScreen() {
  const { isBrand } = useAuth();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ tab?: string }>();
  const tabs = isBrand ? BRAND_TABS : CREATOR_TABS;
  const tab = tabs.some((item) => item.value === params.tab) ? params.tab! : tabs[0].value;
  const [version, setVersion] = useState(0);
  const dirty = useRef(false);
  const onDirty = useCallback((value: boolean) => { dirty.current = value; }, []);
  const key = isBrand ? 'brand-profile' : 'creator-profile';
  const profile = useApi<any>([key], isBrand ? ProfileService.brand : ProfileService.creator);
  const summary = useProfile();
  const percent = summary.data?.completionPercentage;
  const leave = async () => !dirty.current || confirm({ title: 'Leave without saving?', message: 'Your changes on this page will be lost.', confirmLabel: 'Leave', cancelLabel: 'Stay', danger: true });
  const open = async (value: string) => { if (value !== tab && (await leave())) router.setParams({ tab: value }); };
  const refresh = async () => {
    if (!(await leave())) return;
    await Promise.all([[key], ['profile-summary'], ['social-accounts'], ['payout-account'], ['billing-profile']].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    setVersion((value) => value + 1);
  };

  const body = () => {
    if (tab === 'app') return <AppTab />;
    if (tab === 'social') return <SocialTab />;
    if (tab === 'payouts') return <PayoutTab />;
    if (profile.isError && !profile.data) return <ErrorState message={messageOf(profile.error)} onRetry={() => void profile.refetch()} />;
    if (!profile.data) return <SkeletonCards count={2} height={300} />;
    if (tab === 'products') return <ProductsTab products={profile.data.products ?? []} />;
    const Form = { profile: CreatorProfileForm, creator: CreatorWorkForm, company: CompanyForm, goals: GoalsForm, creators: TargetCreatorsForm, billing: BillingTab }[tab]!;
    return <Form key={`${tab}-${version}`} data={profile.data} onDirty={onDirty} />;
  };
  return (
    <Screen title="Account" highlight="Settings" subtitle="Your profile, connections and preferences" onRefresh={refresh}>
      <Card>
        <Row justify="space-between"><Text size={13.5} weight="bold">Profile completeness</Text><Text size={13.5} weight="extrabold" color="accent">{percent === undefined ? '—' : `${percent}%`}</Text></Row>
        <ProgressBar value={percent ?? 0} />
      </Card>
      <Tabs items={tabs} value={tab} onChange={(value) => void open(value)} />
      {body()}
    </Screen>
  );
}
