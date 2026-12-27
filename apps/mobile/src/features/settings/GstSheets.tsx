import React, { useState } from 'react';
import { useOnOpen, useShown } from '@/hooks/useSheetState';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import { BillingService, type GstRegistration } from '@/services/billing.service';
import { Badge, Button, Card, ErrorState, InfoRow, Input, Notice, Row, Sheet, SkeletonCards, Text } from '@/ui';
import { formatDateTime } from '@/utils/dates';
import { GST_STATUS } from './gst';

type Resolve = (body: { acceptProviderName: boolean; updatedBusinessName?: string }) => Promise<unknown>;

/** The GST register has another name for this business: use the registered name, or correct ours and check again. */
export function NameMismatchSheet({ registration, ownName, onClose, onResolve }: { registration: GstRegistration | null; ownName?: string; onClose: () => void; onResolve: Resolve }) {
  const shown = useShown(registration);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState<'accept' | 'rename' | null>(null);
  const [problem, setProblem] = useState('');
  useOnOpen(!!registration, () => { setName(ownName || ''); setProblem(''); });
  const run = async (kind: 'accept' | 'rename') => {
    if (kind === 'rename' && !name.trim()) return setProblem('Enter the correct business name.');
    setBusy(kind);
    setProblem('');
    try { await onResolve(kind === 'accept' ? { acceptProviderName: true } : { acceptProviderName: false, updatedBusinessName: name.trim() }); onClose(); }
    catch (error) { setProblem(messageOf(error)); }
    finally { setBusy(null); }
  };
  return (
    <Sheet open={!!registration} onClose={onClose} locked={!!busy} title="The names are different" subtitle={shown?.gstin}>
      {problem ? <Notice tone="rose">{problem}</Notice> : null}
      <InfoRow label="On the GST register" value={shown?.legalName || 'Not given'} strong />
      {shown?.tradeName ? <InfoRow label="Trade name" value={shown.tradeName} /> : null}
      <InfoRow label="On Zerify" value={ownName || 'Not set'} />
      <Button size="lg" title="Use the registered name" loading={busy === 'accept'} disabled={busy === 'rename'} onPress={() => void run('accept')} />
      <Input label="Or correct your business name" value={name} onChangeText={(text) => { setProblem(''); setName(text); }} />
      <Button size="lg" variant="outline" title="Save name and check again" loading={busy === 'rename'} disabled={busy === 'accept'} onPress={() => void run('rename')} />
    </Sheet>
  );
}

export function GstHistorySheet({ profileId, registration, onClose }: { profileId?: string; registration: GstRegistration | null; onClose: () => void }) {
  const shown = useShown(registration);
  const history = useApi(['gst-history', shown?.id], () => BillingService.history(profileId!, shown!.id), { enabled: !!registration && !!profileId });
  return (
    <Sheet open={!!registration} onClose={onClose} title="Verification history" subtitle={shown?.gstin}>
      {history.isError ? <ErrorState message={messageOf(history.error)} onRetry={() => void history.refetch()} />
        : !history.data ? <SkeletonCards count={2} height={76} />
          : history.data.length ? history.data.map((attempt) => (
            <Card key={attempt.id}>
              <Row justify="space-between"><Text size={13} color="muted">{formatDateTime(attempt.startedAt)}</Text><Badge size="sm" tone={GST_STATUS[attempt.status]?.tone ?? 'slate'}>{GST_STATUS[attempt.status]?.label ?? attempt.status}</Badge></Row>
              {attempt.sanitizedMessage ? <Text size={13} color="secondary">{attempt.sanitizedMessage}</Text> : null}
            </Card>
          )) : <Text size={13.5} color="muted" align="center">This GSTIN has not been checked yet.</Text>}
    </Sheet>
  );
}
