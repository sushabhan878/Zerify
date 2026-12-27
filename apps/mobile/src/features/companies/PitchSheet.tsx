import React, { useState } from 'react';
import { Send } from 'lucide-react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCurrency } from '@/contexts/CurrencyContext';
import { useOnOpen, useShown } from '@/hooks/useSheetState';
import { messageOf } from '@/services/api';
import type { CompanyProfile } from '@/services/directory.service';
import { MessagingService } from '@/services/messaging.service';
import { Button, Counter, Input, Notice, Select, Sheet, useToast } from '@/ui';
import { formatCurrency, getCurrencySymbol } from '@/utils/currency';

const FORMATS = ['Instagram Reel', 'YouTube Dedicated Video', 'YouTube Integration', 'UGC Video', 'TikTok Video', 'LinkedIn Sponsored Post'];

/** Sends the pitch as the first message of a chat with the brand. */
export function PitchSheet({ company, onClose }: { company: CompanyProfile | null; onClose: () => void }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { currency } = useCurrency();
  const [type, setType] = useState(FORMATS[0]);
  const [rate, setRate] = useState('');
  const [message, setMessage] = useState('');
  const [problem, setProblem] = useState('');
  const shown = useShown(company);
  useOnOpen(!!company, () => { setType(FORMATS[0]); setRate(''); setMessage(''); setProblem(''); });

  const send = useMutation({
    mutationFn: (to: CompanyProfile) => MessagingService.createConversation({ participantId: to.userId, initialMessage: `Collaboration pitch: ${type}\nProposed rate: ${formatCurrency(Number(rate), currency)}\n\n${message.trim()}` }),
    onSuccess: ({ conversationId }) => {
      toast.success('Pitch sent');
      void queryClient.invalidateQueries({ queryKey: ['conversations'] });
      onClose();
      router.push(`/chat/${conversationId}`);
    },
    onError: (error) => setProblem(messageOf(error)),
  });
  const submit = () => {
    if (!company) return;
    if (!(Number(rate) > 0)) return setProblem('Enter your proposed rate.');
    if (message.trim().length < 20) return setProblem('Write at least a sentence or two about your idea.');
    setProblem('');
    send.mutate(company);
  };
  return (
    <Sheet open={!!company} onClose={onClose} locked={send.isPending} title={`Pitch ${shown?.companyName ?? ''}`} subtitle="Your pitch opens a chat with this brand" footer={<Button flex size="lg" icon={Send} title="Send pitch" loading={send.isPending} onPress={submit} />}>
      {problem ? <Notice tone="rose">{problem}</Notice> : null}
      <Select label="Content format" options={FORMATS} value={type} onChange={setType} />
      <Input label={`Proposed rate (${currency})`} required prefix={getCurrencySymbol(currency)} value={rate} onChangeText={(value) => { setProblem(''); setRate(value.replace(/[^\d]/g, '')); }} keyboardType="number-pad" placeholder="e.g. 25000" />
      <Input label="Your pitch" required multiline maxLength={2000} right={<Counter value={message} max={2000} />} value={message} onChangeText={(value) => { setProblem(''); setMessage(value); }} placeholder="Introduce yourself, say why your audience fits, and outline your idea" />
    </Sheet>
  );
}
