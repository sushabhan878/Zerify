import React, { useState } from 'react';
import { Send } from 'lucide-react-native';
import { useMutation } from '@tanstack/react-query';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useOnOpen } from '@/hooks/useSheetState';
import { messageOf } from '@/services/api';
import { OfferService, type CampaignOfferItem } from '@/services/offer.service';
import { Button, Counter, InfoRow, Input, Notice, Sheet, useToast } from '@/ui';
import { getCurrencySymbol } from '@/utils/currency';

interface CounterSheetProps { offer: Pick<CampaignOfferItem, 'id' | 'compensationAmount' | 'compensationCurrency'> | null; recipient: string; onClose: () => void; onSent: () => unknown }

/** Proposes a different fee. Used by creators and brands; the amount stays in the offer's own currency. */
export function CounterSheet({ offer, recipient, onClose, onSent }: CounterSheetProps) {
  const toast = useToast();
  const { money } = useCurrency();
  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState('');
  const [problem, setProblem] = useState('');
  useOnOpen(!!offer, () => { setAmount(''); setMessage(''); setProblem(''); });
  const currency = offer?.compensationCurrency || 'INR';

  const send = useMutation({
    mutationFn: (id: string) => OfferService.counterOffer(id, { proposedAmount: Number(amount), proposedCurrency: currency, message: message.trim() || undefined }),
    onSuccess: () => { toast.success(`Counter offer sent to ${recipient}`); onClose(); void onSent(); },
    onError: (error) => setProblem(messageOf(error)),
  });
  const submit = () => {
    if (!offer) return;
    if (!(Number(amount) >= 1)) return setProblem('Enter the amount you want to propose.');
    if (Number(amount) === Number(offer.compensationAmount)) return setProblem('This is the same as the current offer.');
    setProblem('');
    send.mutate(offer.id);
  };

  return (
    <Sheet open={!!offer} onClose={onClose} locked={send.isPending} title="Send a counter offer" subtitle={`Suggest a different fee to ${recipient}`} footer={<Button flex size="lg" icon={Send} title="Send counter offer" loading={send.isPending} onPress={submit} />}>
      {problem ? <Notice tone="rose">{problem}</Notice> : null}
      <InfoRow label="Current offer" value={offer ? money(offer.compensationAmount, currency) : ''} strong />
      <Input label={`Your proposed fee (${currency})`} required prefix={getCurrencySymbol(currency)} value={amount} onChangeText={(value) => { setProblem(''); setAmount(value.replace(/[^\d]/g, '')); }} keyboardType="number-pad" placeholder="e.g. 20000" />
      <Input label="Message" multiline maxLength={500} right={<Counter value={message} max={500} />} value={message} onChangeText={setMessage} placeholder="Explain why this fee is fair" />
    </Sheet>
  );
}
