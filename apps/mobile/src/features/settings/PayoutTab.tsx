import React, { useState } from 'react';
import { Landmark } from 'lucide-react-native';
import { maskAccount } from '@/features/payments/money';
import { PayoutDetailsSheet, usePayoutDetails } from '@/features/payments/PayoutDetailsSheet';
import { messageOf } from '@/services/api';
import { Button, Card, EmptyState, ErrorState, InfoRow, SkeletonCards } from '@/ui';
import { humanize } from '@/utils/text';

export function PayoutTab() {
  const [open, setOpen] = useState(false);
  const { details, pan, account, loading, error, refetch } = usePayoutDetails();
  if (loading) return <SkeletonCards count={1} height={230} />;
  if (error) return <ErrorState message={messageOf(error)} onRetry={() => void refetch()} />;
  const upi = details?.method === 'upi';
  return (
    <>
      {details ? (
        <Card>
          <InfoRow label="Paid to" value={upi ? 'UPI' : 'Bank account'} />
          {upi ? <InfoRow label="UPI ID" value={details.upiId} /> : <><InfoRow label="Account holder" value={details.accountHolderName || '—'} /><InfoRow label="Bank" value={details.bankName || '—'} /><InfoRow label="Account" value={maskAccount(details.accountNumber)} /><InfoRow label="IFSC" value={details.ifscCode || '—'} /></>}
          <InfoRow label="PAN" value={pan ? `•••••• ${pan.slice(-4)}` : 'Not added'} />
          {account?.kycStatus ? <InfoRow label="Identity check" value={humanize(account.kycStatus)} /> : null}
        </Card>
      ) : <EmptyState icon={Landmark} title="No payout account yet" message="Add a UPI ID or bank account so you can withdraw your earnings." />}
      <Button size="lg" icon={Landmark} title={details ? 'Change payout details' : 'Add payout details'} onPress={() => setOpen(true)} />
      <PayoutDetailsSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
