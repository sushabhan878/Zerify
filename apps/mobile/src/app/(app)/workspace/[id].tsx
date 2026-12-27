import { useLocalSearchParams } from 'expo-router';
import { WorkspaceScreen } from '@/features/workspace/WorkspaceScreen';

export default function Page() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <WorkspaceScreen key={id} id={id} />;
}
