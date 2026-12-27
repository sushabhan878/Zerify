import React, { useState } from 'react';
import { BadgeCheck, History, RefreshCw, Trash2 } from 'lucide-react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import { BillingService, type GstRegistration } from '@/services/billing.service';
import { space } from '@/theme';
import { Button, Card, ErrorState, IconButton, InfoRow, Input, Notice, Row, SectionTitle, SkeletonCards, Text, useConfirm, useToast } from '@/ui';
import { formatDate } from '@/utils/dates';
import { GST_STATUS, cleanGstin, gstState, isGstin } from './gst';
import { GstHistorySheet, NameMismatchSheet } from './GstSheets';

const KEY = ['billing-profile'];

export function GstSection() {
  const toast = useToast();
  const confirm = useConfirm();
  const queryClient = useQueryClient();
  const [gstin, setGstin] = useState('');
  const [name, setName] = useState('');
  const [problem, setProblem] = useState('');
  const [mismatch, setMismatch] = useState<GstRegistration | null>(null);
  const [history, setHistory] = useState<GstRegistration | null>(null);
  const profile = useApi(KEY, BillingService.profile);
  const id = profile.data?.id ?? '';
  const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: KEY }), queryClient.invalidateQueries({ queryKey: ['gst-history'] })]);
  const add = useMutation({ mutationFn: () => BillingService.addGst(id, { gstin, autoVerify: true, ...(name.trim() ? { businessName: name.trim() } : {}) }), onSuccess: () => { setGstin(''); setName(''); toast.success('GSTIN added'); }, onError: (error) => setProblem(messageOf(error)), onSettled: refresh });
  const verify = useMutation({ mutationFn: (item: GstRegistration) => BillingService.verifyGst(id, item.id), onError: (error) => toast.error(messageOf(error)), onSettled: refresh });
  const remove = useMutation({ mutationFn: (item: GstRegistration) => BillingService.removeGst(id, item.id), onSuccess: () => toast.success('GSTIN removed'), onError: (error) => toast.error(messageOf(error)), onSettled: refresh });
  const submit = () => { const issue = isGstin(gstin) ? '' : 'Enter a valid 15-character GSTIN.'; setProblem(issue); if (!issue) add.mutate(); };
  const askRemove = async (item: GstRegistration) => { if (await confirm({ title: 'Remove this GSTIN?', message: `${item.gstin} and its verification history are deleted.`, confirmLabel: 'Remove', danger: true })) remove.mutate(item); };

  if (profile.isPending) return <SkeletonCards count={1} height={240} />;
  if (profile.isError && !profile.data) return <ErrorState message={messageOf(profile.error)} onRetry={() => void profile.refetch()} />;
  return (
    <>
      <SectionTitle title="GST" subtitle="Your GSTIN is checked against the GST register" />
      {profile.data.gstRegistrations.map((item) => {
        const status = GST_STATUS[item.internalVerificationStatus] ?? GST_STATUS.UNVERIFIED;
        const differs = item.internalVerificationStatus === 'MISMATCH';
        return (
          <Card key={item.id} pill={status}>
            <Text size={16.5} weight="extrabold" lines={1} adjustsFontSizeToFit>{item.gstin}</Text>
            {item.legalName ? <InfoRow label="Registered name" value={item.legalName} /> : null}
            {item.tradeName ? <InfoRow label="Trade name" value={item.tradeName} /> : null}
            {item.taxpayerType ? <InfoRow label="Taxpayer type" value={item.taxpayerType} /> : null}
            {item.principalPlaceAddress ? <InfoRow label="Address" value={item.principalPlaceAddress} /> : null}
            <InfoRow label={item.verifiedAt ? 'Verified on' : 'State'} value={item.verifiedAt ? formatDate(item.verifiedAt) : gstState(item.gstin) || '—'} />
            <Row gap={space.sm}>
              {differs ? <Button flex size="sm" title="Fix the name" onPress={() => setMismatch(item)} /> : <Button flex size="sm" variant="outline" icon={RefreshCw} title="Check again" loading={verify.isPending && verify.variables?.id === item.id} disabled={verify.isPending} onPress={() => verify.mutate(item)} />}
              <IconButton icon={History} size={38} label={`History of ${item.gstin}`} onPress={() => setHistory(item)} />
              <IconButton icon={Trash2} size={38} tone="rose" label={`Remove ${item.gstin}`} disabled={remove.isPending} onPress={() => void askRemove(item)} />
            </Row>
          </Card>
        );
      })}
      <Card>
        {problem ? <Notice tone="rose">{problem}</Notice> : null}
        <Input label="Add a GSTIN" autoCapitalize="characters" autoCorrect={false} value={gstin} onChangeText={(text) => { setProblem(''); setGstin(cleanGstin(text)); }} placeholder="27AAAAA0000A1Z5" hint={gstState(gstin) || '15 characters, starting with your state code'} />
        <Input label="Registered business name" value={name} onChangeText={setName} placeholder="Optional" />
        <Button icon={BadgeCheck} title="Add and verify" loading={add.isPending} onPress={submit} />
      </Card>
      <NameMismatchSheet registration={mismatch} ownName={profile.data.legalName} onClose={() => setMismatch(null)} onResolve={async (body) => { await BillingService.resolveName(id, mismatch!.id, body); await refresh(); }} />
      <GstHistorySheet profileId={id} registration={history} onClose={() => setHistory(null)} />
    </>
  );
}
