import { useQuery } from '@tanstack/react-query';
import { ProfileService } from '@/services/profile.service';
import { useAuth } from './AuthContext';

/** Name, picture and completion shown in the header, drawer and banners. */
export function useProfile() {
  const { status, isBrand } = useAuth();
  return useQuery({ queryKey: ['profile-summary', isBrand], queryFn: () => ProfileService.summary(isBrand), enabled: status === 'signedIn' });
}
