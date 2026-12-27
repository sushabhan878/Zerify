import React from 'react';
import { Landmark, Smartphone } from 'lucide-react-native';
import { Chip, Input, Row, Segmented } from '@/ui';
import type { BankAccount } from '@/services/payment.service';
import { NO_DESTINATION, maskAccount, type Destination } from './money';

/** UPI ID or bank account. Cards are not accepted here, so no card number ever reaches Zerify. */
export function DestinationFields({ value, onChange, savedUpi = [], savedBanks = [] }: { value: Destination; onChange: (value: Destination) => void; savedUpi?: string[]; savedBanks?: BankAccount[] }) {
  const set = (patch: Partial<Destination>) => onChange({ ...value, ...patch });
  return (
    <>
      <Segmented items={[{ value: 'upi', label: 'UPI', icon: Smartphone }, { value: 'bank_transfer', label: 'Bank account', icon: Landmark }]} value={value.method} onChange={(method) => set({ method })} />
      {value.method === 'upi' ? (
        <>
          {savedUpi.length ? <Row wrap>{savedUpi.map((upiId) => <Chip key={upiId} label={upiId} selected={value.upiId === upiId} onPress={() => set({ upiId })} />)}</Row> : null}
          <Input label="UPI ID" required autoCapitalize="none" autoCorrect={false} keyboardType="email-address" value={value.upiId} onChangeText={(upiId) => set({ upiId: upiId.trim() })} placeholder="name@okhdfcbank" />
        </>
      ) : (
        <>
          {savedBanks.length ? <Row wrap>{savedBanks.map((bank) => <Chip key={bank.accountNumber} label={`${bank.bankName || 'Bank'} ${maskAccount(bank.accountNumber)}`} selected={value.accountNumber === bank.accountNumber} onPress={() => onChange({ ...NO_DESTINATION, ...bank, bankName: bank.bankName || 'Bank', method: 'bank_transfer', confirm: bank.accountNumber })} />)}</Row> : null}
          <Input label="Account holder" required autoCapitalize="words" value={value.accountHolderName} onChangeText={(accountHolderName) => set({ accountHolderName })} placeholder="As written in the passbook" />
          <Input label="Bank name" required value={value.bankName} onChangeText={(bankName) => set({ bankName })} placeholder="e.g. HDFC Bank" />
          <Input label="Account number" required keyboardType="number-pad" secureTextEntry value={value.accountNumber} onChangeText={(text) => set({ accountNumber: text.replace(/\D/g, '').slice(0, 20) })} />
          <Input label="Repeat account number" required keyboardType="number-pad" value={value.confirm} onChangeText={(text) => set({ confirm: text.replace(/\D/g, '').slice(0, 20) })} />
          <Input label="IFSC code" required autoCapitalize="characters" autoCorrect={false} value={value.ifscCode} onChangeText={(text) => set({ ifscCode: text.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 11) })} placeholder="HDFC0001234" />
        </>
      )}
    </>
  );
}
