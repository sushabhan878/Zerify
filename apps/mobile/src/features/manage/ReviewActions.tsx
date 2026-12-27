import React, { useState } from 'react';
import { Check } from 'lucide-react-native';
import { useMutation } from '@tanstack/react-query';
import { messageOf } from '@/services/api';
import { DeliverableService, type ParticipantDeliverableItem } from '@/services/deliverable.service';
import { space } from '@/theme';
import { Button, Checkbox, Counter, Input, Notice, Row, Stack, TextLink, useConfirm, useToast } from '@/ui';

type Decision = 'APPROVED' | 'REVISION_REQUESTED' | 'REJECTED' | 'VERIFY';
const DONE: Record<Decision, string> = { APPROVED: 'Approved', REVISION_REQUESTED: 'Changes requested', REJECTED: 'Rejected', VERIFY: 'Publication verified' };

/** The brand's decision on one submission. The version is sent along, so a newer upload is never approved by accident. */
export function ReviewActions({ deliverable: item, onDone }: { deliverable: ParticipantDeliverableItem; onDone: () => unknown }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [feedback, setFeedback] = useState('');
  const [checked, setChecked] = useState(false);
  const [reopened, setReopened] = useState(false);
  const act = useMutation({
    mutationFn: (decision: Decision) => (decision === 'VERIFY' ? DeliverableService.verifyDeliverable(item.id, item.version) : DeliverableService.reviewDeliverable(item.id, { decision, expectedVersion: item.version, comments: feedback.trim() || undefined })),
    onSuccess: (_, decision) => { toast.success(DONE[decision]); setFeedback(''); setChecked(false); setReopened(false); },
    onError: (error) => toast.error(messageOf(error)),
    onSettled: onDone,
  });
  const published = item.status === 'PUBLISHED';
  if (!published && !['SUBMITTED', 'READY_TO_PUBLISH'].includes(item.status)) return null;
  const approved = item.status === 'READY_TO_PUBLISH';
  // An approval can still be taken back until the post is live.
  if (approved && !reopened) return <TextLink title="Change your decision" onPress={() => setReopened(true)} />;
  const noRevisions = item.revisionCount >= (item.requirements?.revisionLimit ?? 2);
  const busy = act.isPending ? act.variables : null;
  const reject = async () => {
    if (await confirm({ title: published ? 'Reject this publication?' : 'Reject this submission?', message: 'The creator sees your feedback. Ask for changes instead if the content can still be fixed.', confirmLabel: 'Reject', danger: true })) act.mutate('REJECTED');
  };
  return (
    <Stack gap={space.md}>
      {published ? <Checkbox label="I opened the live post. It is public, belongs to this creator and meets the brief." checked={checked} onChange={setChecked} /> : null}
      {approved ? null : <Button variant="success" icon={Check} title={published ? 'Mark as verified' : item.revisions?.[0]?.isFinal ? 'Approve final content' : 'Approve draft'} disabled={!!busy || (published && !checked)} loading={busy === 'APPROVED' || busy === 'VERIFY'} onPress={() => act.mutate(published ? 'VERIFY' : 'APPROVED')} />}
      <Input label="Feedback" hint="Needed to ask for changes or reject" multiline maxLength={5000} right={<Counter value={feedback} max={5000} />} value={feedback} onChangeText={setFeedback} placeholder="Say exactly what should change, with timestamps if you can" />
      {noRevisions ? <Notice tone="amber">All agreed revisions have been used.</Notice> : null}
      <Row gap={space.sm}>
        <Button flex variant="outline" title="Ask for changes" disabled={!!busy || !feedback.trim() || noRevisions} loading={busy === 'REVISION_REQUESTED'} onPress={() => act.mutate('REVISION_REQUESTED')} />
        <Button flex variant="outline" title="Reject" disabled={!!busy || !feedback.trim()} loading={busy === 'REJECTED'} onPress={() => void reject()} />
      </Row>
    </Stack>
  );
}
