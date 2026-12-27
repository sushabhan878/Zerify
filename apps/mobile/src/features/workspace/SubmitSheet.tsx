import React, { useState } from 'react';
import { Link2, Send } from 'lucide-react-native';
import { useMutation } from '@tanstack/react-query';
import { useOnOpen, useShown } from '@/hooks/useSheetState';
import { openLink } from '@/lib/links';
import { messageOf } from '@/services/api';
import { DeliverableService, type ParticipantDeliverableItem } from '@/services/deliverable.service';
import { Button, Checkbox, Field, Input, Notice, Segmented, Sheet, TextLink, useToast } from '@/ui';
import { getExpectedUrlPlaceholder, validatePublishedUrl } from '@/utils/validatePublishedUrl';

export interface SubmitTarget { deliverable: ParticipantDeliverableItem; publication: boolean }
const EMPTY = { stage: 'draft' as 'draft' | 'final', url: '', caption: '', notes: '', confirmed: false };

/** Sends a content link for review, or the live link once the content is approved. */
export function SubmitSheet({ target, onClose, onSent }: { target: SubmitTarget | null; onClose: () => void; onSent: () => unknown }) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [problem, setProblem] = useState('');
  const { deliverable, publication } = useShown(target) ?? {};
  useOnOpen(!!target, () => { setForm(EMPTY); setProblem(''); });
  const set = (patch: Partial<typeof EMPTY>) => { setProblem(''); setForm((current) => ({ ...current, ...patch })); };
  const url = form.url.trim();

  const send = useMutation({
    mutationFn: ({ deliverable: item, publication: live }: SubmitTarget) => live
      ? DeliverableService.publishDeliverable(item.id, { publishedUrl: url, expectedVersion: item.version })
      : DeliverableService.submitDraft(item.id, { submissionType: 'LINK', isFinal: form.stage === 'final', expectedVersion: item.version, confirmed: true, contentUrl: url, caption: form.caption.trim() || undefined, notes: form.notes.trim() || undefined }),
    onSuccess: (_, { publication: live }) => { toast.success(live ? 'Live link sent to the brand' : 'Sent for brand review'); onClose(); void onSent(); },
    onError: (error) => { setProblem(messageOf(error)); void onSent(); },
  });
  const submit = () => {
    if (!target) return;
    if (!/^https:\/\/[^\s/]+\.[^\s]+$/i.test(url)) return setProblem('Enter a full link that starts with https://');
    if (target.publication) {
      const check = validatePublishedUrl(url, target.deliverable.platform, target.deliverable.type);
      if (!check.isValid) return setProblem(check.error || 'Enter a valid link to your published post.');
    }
    if (!form.confirmed) return setProblem('Confirm that this is your original work before sending.');
    send.mutate(target);
  };

  return (
    <Sheet
      open={!!target}
      onClose={onClose}
      locked={send.isPending}
      title={publication ? 'Submit live post' : 'Submit content'}
      subtitle={deliverable?.title || deliverable?.type}
      footer={<Button flex size="lg" icon={Send} title={publication ? 'Send for verification' : 'Send for review'} loading={send.isPending} onPress={submit} />}
    >
      {problem ? <Notice tone="rose">{problem}</Notice> : null}
      {!publication ? (
        <Field label="Submission stage" hint={form.stage === 'draft' ? 'The brand reviews your draft before you publish.' : 'Finished content, ready for approval.'}>
          <Segmented items={[{ value: 'draft', label: 'Draft' }, { value: 'final', label: 'Final' }]} value={form.stage} onChange={(stage) => set({ stage })} />
        </Field>
      ) : null}
      <Input
        label={publication ? 'Live post link' : 'Content link'}
        required
        icon={Link2}
        value={form.url}
        onChangeText={(value) => set({ url: value })}
        placeholder={publication ? getExpectedUrlPlaceholder(deliverable?.platform, deliverable?.type) : 'https://drive.google.com/…'}
        hint={publication ? 'The public link to your post' : 'Google Drive, Dropbox, Frame.io or Loom'}
        right={url ? <TextLink title="Test link" onPress={() => { void openLink(url).then((opened) => { if (!opened) setProblem('This link could not be opened.'); }); }} /> : undefined}
        keyboardType="url"
        autoCapitalize="none"
        autoCorrect={false}
      />
      {!publication ? (
        <>
          <Input label="Caption, hashtags and mentions" multiline maxLength={5000} value={form.caption} onChangeText={(caption) => set({ caption })} placeholder="The caption you plan to use" />
          <Input label="Note for the brand" multiline maxLength={5000} value={form.notes} onChangeText={(notes) => set({ notes })} placeholder="Anything the reviewer should know" />
        </>
      ) : null}
      <Checkbox label="This is my original work, follows the brief, and the brand can open the link without asking for access." checked={form.confirmed} onChange={(confirmed) => set({ confirmed })} />
    </Sheet>
  );
}
