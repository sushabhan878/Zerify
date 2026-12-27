import React from 'react';
import { ProfileService } from '@/services/profile.service';
import { Card, Input } from '@/ui';
import { GstSection } from './GstSection';
import { SaveBar } from './SaveBar';
import { useSettingsForm, type FormProps } from './useSettingsForm';

export function BillingTab({ data, onDirty }: FormProps) {
  const state = useSettingsForm({
    initial: { billingEmail: (data.escrowSetup?.billingEmail || '') as string },
    check: (form) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.billingEmail.trim()) ? '' : 'Enter a valid email address.'),
    save: async (form) => {
      // The same record holds the saved withdrawal accounts, so read the newest copy before changing one field.
      const latest = await ProfileService.brand();
      return ProfileService.updateBrand('escrow-setup', { escrowSetup: { ...latest.escrowSetup, billingEmail: form.billingEmail.trim() } });
    },
    onDirty,
  });
  return (
    <>
      <Card>
        <Input label="Billing email" required keyboardType="email-address" autoCapitalize="none" autoCorrect={false} value={state.form.billingEmail} onChangeText={(billingEmail) => state.set({ billingEmail })} placeholder="finance@company.com" hint="Invoices are sent here" />
        <SaveBar form={state} />
      </Card>
      <GstSection />
    </>
  );
}
