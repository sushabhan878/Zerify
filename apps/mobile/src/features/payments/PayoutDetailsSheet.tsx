import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useOnOpen } from '@/hooks/useSheetState';
import { useApi } from '@/lib/query';
import { messageOf } from '@/services/api';
import { PaymentService } from '@/services/payment.service';
import { ProfileService } from '@/services/profile.service';
import { Button, Input, Notice, Sheet, useToast } from '@/ui';
import { DestinationFields } from './DestinationFields';
import { NO_DESTINATION, destinationProblem, type Destination } from './money';

/** The creator's saved payout details, as form values. */
export function usePayoutDetails() {
  const account = useApi(['payout-account'], PaymentService.payoutAccount);
  const profile = useApi(['creator-profile'], ProfileService.creator);
  const saved = profile.data?.paymentDetails;
  const bank = !!saved?.accountNumber && /^\d+$/.test(saved.accountNumber);
  const details: Partial<Destination> | undefined = saved?.upiId || bank ? {
    method: saved.upiId ? 'upi' : 'bank_transfer', upiId: saved.upiId || '',
    ...(bank ? { accountHolderName: account.data?.accountHolderName || '', bankName: saved.bankName || '', accountNumber: saved.accountNumber, confirm: saved.accountNumber, ifscCode: saved.ifscCode || '' } : {}),
  } : undefined;
  return { details, pan: (saved?.panTaxId || '') as string, account: account.data, loading: profile.isPending, error: profile.isError && !profile.data ? profile.error : null, refetch: () => Promise.all([account.refetch(), profile.refetch()]) };
}

export function PayoutDetailsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { details, pan: savedPan } = usePayoutDetails();
  const [to, setTo] = useState<Destination>(NO_DESTINATION);
  const [pan, setPan] = useState('');
  const [problem, setProblem] = useState('');
  useOnOpen(open, () => { setTo({ ...NO_DESTINATION, ...details }); setPan(savedPan); setProblem(''); });
  const save = useMutation({
    mutationFn: async () => {
      const upi = to.method === 'upi';
      await ProfileService.updateCreator('payment-details', { bankName: upi ? '' : to.bankName.trim(), accountNumber: upi ? '' : to.accountNumber, ifscCode: upi ? '' : to.ifscCode, upiId: upi ? to.upiId : '', panTaxId: pan });
      // Only the last four digits go to the payout record.
      await PaymentService.linkPayoutAccount(upi ? { accountHolderName: to.accountHolderName.trim() || 'Creator', bankName: 'UPI Account' } : { accountHolderName: to.accountHolderName.trim(), bankName: to.bankName.trim(), accountLast4: to.accountNumber.slice(-4), ifscCode: to.ifscCode });
    },
    onSuccess: () => { toast.success('Payout details saved'); onClose(); },
    onError: (error) => setProblem(messageOf(error)),
    onSettled: () => Promise.all([['payout-account'], ['creator-profile'], ['profile-summary']].map((queryKey) => queryClient.invalidateQueries({ queryKey }))),
  });
  const submit = () => {
    const issue = destinationProblem(to) || (pan && !/^[A-Z]{5}\d{4}[A-Z]$/.test(pan) ? 'Enter a valid PAN, such as ABCDE1234F.' : '');
    setProblem(issue);
    if (!issue) save.mutate();
  };
  return (
    <Sheet open={open} onClose={onClose} locked={save.isPending} tall title="Payout details" subtitle="Where your earnings are sent" footer={<Button flex size="lg" icon={ShieldCheck} title="Save details" loading={save.isPending} onPress={submit} />}>
      {problem ? <Notice tone="rose">{problem}</Notice> : null}
      <DestinationFields value={to} onChange={(value) => { setProblem(''); setTo(value); }} />
      <Input label="PAN" autoCapitalize="characters" autoCorrect={false} value={pan} onChangeText={(text) => { setProblem(''); setPan(text.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 10)); }} placeholder="ABCDE1234F" hint="Optional. Needed for tax records." />
    </Sheet>
  );
}
