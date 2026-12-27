import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { messageOf } from '@/services/api';
import { useToast } from '@/ui';

export interface FormProps { data: any; onDirty: (dirty: boolean) => void }

/** Values, unsaved-change tracking and saving for one settings tab. A background refresh never replaces what was typed. */
export function useSettingsForm<T extends object>({ initial, check, save, onDirty, after }: { initial: T; check?: (form: T) => string; save: (form: T) => Promise<unknown>; onDirty: (dirty: boolean) => void; after?: () => unknown }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState(initial);
  const [form, setForm] = useState(initial);
  const [problem, setProblem] = useState('');
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  useEffect(() => { onDirty(dirty); return () => onDirty(false); }, [dirty, onDirty]);
  const mutation = useMutation({
    mutationFn: async (values: T) => { await save(values); await after?.(); return values; },
    onSuccess: (values) => { setSaved(values); toast.success('Changes saved'); },
    onError: (error) => setProblem(messageOf(error)),
    onSettled: () => Promise.all([['creator-profile'], ['brand-profile'], ['profile-summary'], ['onboarding'], ['eligibility']].map((queryKey) => queryClient.invalidateQueries({ queryKey }))),
  });
  const set = (patch: Partial<T>) => { setProblem(''); setForm((current) => ({ ...current, ...patch })); };
  const toggle = (key: keyof T, value: string) => { const list = (form[key] as string[]) || []; set({ [key]: list.includes(value) ? list.filter((item) => item !== value) : [...list, value] } as Partial<T>); };
  const submit = () => { const issue = check?.(form) || ''; setProblem(issue); if (!issue) mutation.mutate(form); };
  return { form, set, toggle, submit, problem, dirty, saving: mutation.isPending };
}

export const withExtras = (options: string[], chosen: string[]) => [...options, ...chosen.filter((value) => !options.includes(value))];
