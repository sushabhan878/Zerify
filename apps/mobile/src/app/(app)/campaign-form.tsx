import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useBrandCampaigns } from '@/features/manage/brandData';
import { CampaignForm } from '@/features/wizard/CampaignForm';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import { CampaignService } from '@/services/campaign.service';
import { useTheme } from '@/theme';
import { ErrorState, Screen, SkeletonCards, StackHeader } from '@/ui';

export default function Page() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { colors } = useTheme();
  const campaigns = useBrandCampaigns();
  // Always edits the latest version, never one that was loaded some time ago.
  const existing = useApi(['campaign-form', id ?? ''], () => CampaignService.getCampaignDetails(id!), { enabled: !!id, staleTime: 0 });
  const titles = (campaigns.data ?? []).map((campaign) => campaign.title.trim().toLowerCase());
  if (!id) return <CampaignForm titles={titles} />;
  if (existing.data?.id === id && existing.isFetchedAfterMount) return <CampaignForm key={id} campaign={existing.data} titles={titles} />;
  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <StackHeader title="Edit campaign" subtitle=" " />
      <Screen>{existing.isError ? <ErrorState message={messageOf(existing.error)} onRetry={() => void existing.refetch()} /> : <SkeletonCards count={3} height={180} />}</Screen>
    </View>
  );
}
