import { useLocalSearchParams } from 'expo-router';
import { CompanyScreen } from '@/features/companies/CompanyScreen';

export default function Page() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CompanyScreen key={id} id={id} />;
}
