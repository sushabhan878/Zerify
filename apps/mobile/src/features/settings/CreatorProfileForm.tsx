import React, { useState } from 'react';
import { PHONE_CODES } from '@/constants/phone-codes';
import { useAuth } from '@/contexts/AuthContext';
import { ImageField } from '@/features/shared/ImageField';
import { ProfileService } from '@/services/profile.service';
import { Card, Counter, DateField, Input, Select } from '@/ui';
import { SaveBar } from './SaveBar';
import { useSettingsForm, type FormProps } from './useSettingsForm';

const today = new Date().toISOString().slice(0, 10);

export function CreatorProfileForm({ data, onDirty }: FormProps) {
  const { user, refreshUser } = useAuth();
  const [uploading, setUploading] = useState(false);
  const state = useSettingsForm({
    initial: { avatarUrl: data.avatarUrl || '', name: data.user?.name || user?.name || '', handle: (data.handle || '').replace(/^@/, ''), bio: data.bio || '', location: data.location || '', phoneCode: data.phoneCode || '+91', phoneNumber: data.phoneNumber || '', dob: (data.dob || '').slice(0, 10), gender: data.gender || '' },
    check: (form) => (uploading ? 'Wait for the picture to finish uploading.' : !form.name.trim() ? 'Enter your name.' : !/^[a-zA-Z0-9._]{2,30}$/.test(form.handle) ? 'A username has 2 to 30 letters, numbers, dots or underscores.' : form.phoneNumber && !/^\d{6,15}$/.test(form.phoneNumber) ? 'Enter a valid phone number.' : ''),
    save: (form) => ProfileService.updateCreator('profile', { ...form, name: form.name.trim(), handle: `@${form.handle}`, avatarUrl: form.avatarUrl || null }),
    after: refreshUser,
    onDirty,
  });
  const { form, set } = state;
  return (
    <>
      <Card>
        <ImageField label="Profile picture" hint="A clear, square photo works best" square height={120} value={form.avatarUrl} onChange={(avatarUrl) => set({ avatarUrl })} onBusy={setUploading} />
        <Input label="Full name" required autoComplete="name" value={form.name} onChangeText={(name) => set({ name })} />
        <Input label="Username" required prefix="@" autoCapitalize="none" autoCorrect={false} value={form.handle} onChangeText={(text) => set({ handle: text.replace(/^@/, '').replace(/\s/g, '') })} />
        <Input label="Bio" multiline maxLength={500} right={<Counter value={form.bio} max={500} />} value={form.bio} onChangeText={(bio) => set({ bio })} placeholder="What do you create, and for whom?" />
        <Input label="Location" value={form.location} onChangeText={(location) => set({ location })} placeholder="City, country" />
      </Card>
      <Card>
        <Select label="Country code" options={PHONE_CODES} value={form.phoneCode} onChange={(phoneCode) => set({ phoneCode })} />
        <Input label="Phone number" keyboardType="phone-pad" autoComplete="tel-national" value={form.phoneNumber} onChangeText={(text) => set({ phoneNumber: text.replace(/\D/g, '').slice(0, 15) })} />
        <DateField label="Date of birth" value={form.dob} max={today} onChange={(dob) => set({ dob })} />
        <Select label="Gender" options={['Male', 'Female', 'Prefer not to say']} value={form.gender} placeholder="Choose" onChange={(gender) => set({ gender })} />
      </Card>
      <SaveBar form={state} />
    </>
  );
}
