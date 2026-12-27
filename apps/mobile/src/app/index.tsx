import { useEffect } from 'react';
import { router } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';

/** Start of the app, and where signing in or out lands. It is always replaced, so it is only mounted while it is the current screen. */
export default function Start() {
  const { status, isBrand } = useAuth();
  const target = status !== 'signedIn' ? '/login' : isBrand ? '/overview' : '/statistics';
  // An ordinary effect, because no focus event is sent when the navigator swaps its protected screens after signing in or out.
  useEffect(() => {
    const timer = setTimeout(() => router.replace(target));
    return () => clearTimeout(timer);
  }, [target]);
  return null;
}
