import { useLocalSearchParams } from 'expo-router';
import { CollabScreen } from '@/features/manage/CollabScreen';

export default function Page() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CollabScreen key={id} id={id} />;
}
