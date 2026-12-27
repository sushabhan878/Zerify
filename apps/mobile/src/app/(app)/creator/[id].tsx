import { useLocalSearchParams } from 'expo-router';
import { CreatorScreen } from '@/features/creators/CreatorScreen';

export default function Page() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CreatorScreen key={id} id={id} />;
}
