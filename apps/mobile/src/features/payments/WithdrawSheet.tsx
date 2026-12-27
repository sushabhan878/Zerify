import React, { useState } from 'react';
import { ArrowUpRight } from 'lucide-react-native';
import { useMutation } from '@tanstack/react-query';
import { useOnOpen } from '@/hooks/useSheetState';
import { ApiError, messageOf } from '@/services/api';
import { PaymentService, type BankAccount } from '@/services/payment.service';
import { Button, InfoRow, Input, Notice, Sheet, TextLink, Toggle, useConfirm, useToast } from '@/ui';
import { formatCurrency } from '@/utils/currency';
import { DestinationFields } from './DestinationFields';
import { CREATOR_FEE_PERCENT, NO_DESTINATION, destinationProblem, maskAccount, withdrawalBreakdown, withdrawalProblem, type Destination } from './money';

interface WithdrawSheetProps { open: boolean; onClose: () => void; balance: number; creator: boolean; initial?: Partial<Destination>; savedUpi?: string[]; savedBanks?: BankAccount[]; onDone: () => unknown }
const rupees = (value: number) => formatCurrency(value, 'INR', { showDecimals: true });

export function WithdrawSheet({ open, onClose, balance, creator, initial, savedUpi, savedBanks, onDone }: WithdrawSheetProps) {
  const toast = useToast();
  const confirm = useConfirm();
  const [text, setText] = useState('');
  const [to, setTo] = useState<Destination>(NO_DESTINATION);
  const [save, setSave] = useState(false);
  const [problem, setProblem] = useState('');
  const [unsure, setUnsure] = useState(false);
  useOnOpen(open, () => { setText(balance >= 1 ? String(Math.floor(balance)) : ''); setTo({ ...NO_DESTINATION, ...initial }); setSave(false); setProblem(''); setUnsure(false); });
  const { gross, fee, net } = withdrawalBreakdown(Number(text) || 0, creator);

  const withdraw = useMutation({
    mutationFn: () => PaymentService.withdrawFromWallet({
      amount: net, ...(creator ? { grossAmount: gross } : {}), payoutMethod: to.method, saveDestination: !creator && save,
      ...(to.method === 'upi' ? { upiId: to.upiId } : { bankAccount: { accountHolderName: to.accountHolderName.trim(), bankName: to.bankName.trim(), accountNumber: to.accountNumber, ifscCode: to.ifscCode } }),
    }),
    onSuccess: (result) => { toast.success(result.status === 'COMPLETED' ? `${rupees(net)} sent` : `${rupees(net)} is on its way. We will update the status here.`); onClose(); },
    onError: (error) => {
      // Without an answer the transfer may still have gone through, so trying again blindly could pay out twice.
      const lost = error instanceof ApiError && (error.status === 0 || error.status >= 502);
      setUnsure(lost);
      setProblem(lost ? 'We could not confirm this withdrawal. Check your history before you try again, because it may already be on its way.' : messageOf(error));
    },
    onSettled: onDone,
  });
  const submit = async () => {
    const issue = withdrawalProblem(Number(text), balance, creator) || destinationProblem(to);
    setProblem(issue);
    if (issue) return;
    const target = to.method === 'upi' ? to.upiId : `${to.bankName.trim()} ${maskAccount(to.accountNumber)}`;
    if (await confirm({ title: `Withdraw ${rupees(net)}?`, message: `The money goes to ${target}. A transfer to a wrong account cannot be reversed.`, confirmLabel: 'Withdraw' })) withdraw.mutate();
  };
  const change = <T,>(setter: (value: T) => void) => (value: T) => { if (!unsure) setProblem(''); setter(value); };

  return (
    <Sheet open={open} onClose={onClose} locked={withdraw.isPending} tall title="Withdraw money" subtitle={`Available: ${rupees(balance)}`} footer={unsure ? <Button flex size="lg" variant="outline" title="Close and check history" onPress={onClose} /> : <Button flex size="lg" icon={ArrowUpRight} title={net > 0 ? `Withdraw ${rupees(net)}` : 'Withdraw'} loading={withdraw.isPending} onPress={() => void submit()} />}>
      {problem ? <Notice tone="rose">{problem}</Notice> : null}
      <Input label={creator ? 'Amount from your balance' : 'Amount'} required prefix="₹" keyboardType="number-pad" value={text} onChangeText={(value) => change(setText)(value.replace(/\D/g, '').slice(0, 9))} right={<TextLink title="Use all" size={12} onPress={() => change(setText)(String(Math.floor(balance)))} />} />
      {creator ? <><InfoRow label={`Zerify fee (${CREATOR_FEE_PERCENT}%)`} value={`− ${rupees(fee)}`} /><InfoRow label="You receive" value={rupees(net)} strong /></> : null}
      <DestinationFields value={to} onChange={change(setTo)} savedUpi={savedUpi} savedBanks={savedBanks} />
      {!creator ? <Toggle label="Remember this account" description="Use it again for your next withdrawal" value={save} onChange={setSave} /> : null}
    </Sheet>
  );
}
