import React from 'react';
import { Save } from 'lucide-react-native';
import { Button, Notice } from '@/ui';

/** Ends every settings form. The button stays in place, so nothing moves when something changes. */
export function SaveBar({ form }: { form: { problem: string; dirty: boolean; saving: boolean; submit: () => void } }) {
  return (
    <>
      {form.problem ? <Notice tone="rose">{form.problem}</Notice> : null}
      <Button size="lg" icon={Save} title="Save changes" disabled={!form.dirty} loading={form.saving} onPress={form.submit} />
    </>
  );
}
