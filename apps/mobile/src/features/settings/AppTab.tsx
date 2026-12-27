import React, { useState } from 'react';
import { LogOut, Moon, Sun } from 'lucide-react-native';
import Constants from 'expo-constants';
import { useAuth } from '@/contexts/AuthContext';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useTheme } from '@/theme';
import { Button, Card, Field, InfoRow, Segmented, Text, useConfirm } from '@/ui';

export function AppTab() {
  const { user, signOut } = useAuth();
  const { currency } = useCurrency();
  const { mode, setMode } = useTheme();
  const confirm = useConfirm();
  const [leaving, setLeaving] = useState(false);
  const logOut = async () => {
    if (!(await confirm({ title: 'Log out?', message: 'You can log in again at any time.', confirmLabel: 'Log out' }))) return;
    setLeaving(true);
    try { await signOut(); } finally { setLeaving(false); }
  };
  return (
    <>
      <Card>
        <Field label="Appearance"><Segmented items={[{ value: 'light', label: 'Light', icon: Sun }, { value: 'dark', label: 'Dark', icon: Moon }]} value={mode} onChange={setMode} /></Field>
        <InfoRow label="Currency" value={currency} />
        <Text size={12} color="muted">More currencies are coming soon.</Text>
      </Card>
      <Card>
        <InfoRow label="Signed in as" value={user?.email || '—'} />
        <InfoRow label="App version" value={Constants.expoConfig?.version || '—'} />
        <Button variant="danger" icon={LogOut} title="Log out" loading={leaving} onPress={() => void logOut()} />
      </Card>
    </>
  );
}
