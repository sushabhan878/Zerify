import { useLocalSearchParams } from 'expo-router';
import { ManageScreen } from '@/features/manage/ManageScreen';

export default function Page() {
  const { id, tab } = useLocalSearchParams<{ id: string; tab?: string }>();
  return <ManageScreen key={id} id={id} initialTab={tab} />;
}
