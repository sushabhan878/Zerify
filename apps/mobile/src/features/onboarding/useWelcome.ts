import { useEffect } from 'react';
import { router } from 'expo-router';
import { prefs } from '@/lib/storage';

/** Opens the setup checklist once, right after an account is created. */
export function useWelcome() {
  useEffect(() => {
    void prefs.get('show_onboarding').then(async (value) => {
      if (value !== 'true') return;
      await prefs.remove('show_onboarding');
      router.push('/onboarding');
    });
  }, []);
}
