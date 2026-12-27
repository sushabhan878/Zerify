import { useEffect, useRef, useState } from 'react';
import { randomUUID } from 'expo-crypto';
import { useOnOpen } from '@/hooks/useSheetState';
import { WEB_URL } from '@/lib/config';
import { messageOf } from '@/services/api';
import { PaymentService, paymentState, type CheckoutOrder } from '@/services/payment.service';

export interface CheckoutRequest { campaignId?: string; title?: string; amount?: number }
export type CheckoutPhase = 'amount' | 'starting' | 'page' | 'checking' | 'paid' | 'pending' | 'failed' | 'error';
export const RETURN_URL = `${WEB_URL}/dashboard/payments`;

const CHECKS = 5;
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** One payment from start to a confirmed answer. Only the server, which asks the provider, can say that it was paid. */
export function useCheckout(request: CheckoutRequest | null, onPaid: () => unknown) {
  const [phase, setPhase] = useState<CheckoutPhase>('amount');
  const [order, setOrder] = useState<CheckoutOrder | null>(null);
  const [problem, setProblem] = useState('');
  const [attempt, setAttempt] = useState('');
  const run = useRef(0);
  useOnOpen(!!request, () => { setPhase('amount'); setOrder(null); setProblem(''); setAttempt(randomUUID()); });
  // Answers for a sheet that was closed are ignored.
  useEffect(() => () => { run.current += 1; }, [request]);

  const start = async (amount: number) => {
    const current = ++run.current;
    setPhase('starting');
    try {
      // The same attempt and amount always give the same order, so a double tap cannot charge twice.
      const next = await PaymentService.createOrder({ amount, campaignId: request?.campaignId, idempotencyKey: `app_${attempt}_${amount}`, returnUrl: RETURN_URL });
      if (current !== run.current) return;
      setOrder(next);
      if (next.paymentSessionId) return setPhase('page');
      setProblem('The payment page is not available right now. You have not been charged.');
    } catch (error) {
      if (current !== run.current) return;
      setProblem(messageOf(error));
    }
    setPhase('error');
  };

  const check = async () => {
    if (!order) return;
    const current = ++run.current;
    setPhase('checking');
    for (let count = 0; count < CHECKS; count += 1) {
      if (count) await wait(2000);
      if (current !== run.current) return;
      const result = await PaymentService.verify(order.id, request?.campaignId).catch(() => null);
      if (current !== run.current) return;
      const state = paymentState(result?.status);
      if (state === 'pending') continue;
      setPhase(state);
      if (state === 'paid') void onPaid();
      else { setProblem(result?.failureReason || 'The payment did not go through.'); setAttempt(randomUUID()); }
      return;
    }
    setPhase('pending');
  };

  return { phase, order, problem, start, check, fail: (message: string) => { setProblem(message); setPhase('error'); setAttempt(randomUUID()); }, again: () => setPhase('amount') };
}
