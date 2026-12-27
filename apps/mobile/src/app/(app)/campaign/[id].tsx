import { useLocalSearchParams } from 'expo-router';
import { CampaignDetailScreen } from '@/features/discover/CampaignDetailScreen';

export default function Page() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CampaignDetailScreen key={id} id={id} />;
}
