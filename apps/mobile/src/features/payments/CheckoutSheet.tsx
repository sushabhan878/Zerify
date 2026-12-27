import React, { useState } from 'react';
import { CheckCircle2, Clock3, Lock, XCircle } from 'lucide-react-native';
import { ActivityIndicator, Linking, Platform, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { useOnOpen, useShown } from '@/hooks/useSheetState';
import { IS_SANDBOX } from '@/lib/config';
import { space, useTheme } from '@/theme';
import { Button, Chip, IconTile, InfoRow, Input, Notice, Row, Sheet, Stack, Text, useConfirm, useToast } from '@/ui';
import { formatCurrency } from '@/utils/currency';
import { checkoutPage, nextStep } from './checkoutPage';
import { RETURN_URL, useCheckout, type CheckoutRequest } from './useCheckout';

const PRESETS = [1000, 5000, 10000, 25000];
const MIN_TOPUP = 100;
const RESULT = {
  paid: { icon: CheckCircle2, tone: 'emerald', title: 'Payment received' },
  pending: { icon: Clock3, tone: 'amber', title: 'Still waiting for confirmation' },
  failed: { icon: XCircle, tone: 'rose', title: 'Payment not completed' },
  error: { icon: XCircle, tone: 'rose', title: 'Payment could not start' },
} as const;

/** Adds money to the wallet, or funds one campaign when `request.campaignId` is set. */
export function CheckoutSheet({ request, onClose, onPaid }: { request: CheckoutRequest | null; onClose: () => void; onPaid: () => unknown }) {
  const { colors } = useTheme();
  const toast = useToast();
  const confirm = useConfirm();
  const shown = useShown(request);
  const [text, setText] = useState('');
  const { phase, order, problem, start, check, fail, again } = useCheckout(request, onPaid);
  useOnOpen(!!request, () => setText(request?.amount ? String(request.amount) : ''));
  const fixed = shown?.amount !== undefined;
  const amount = Number(text);
  const tooLow = !fixed && !!text && amount < MIN_TOPUP;
  const rupees = formatCurrency(amount || 0, 'INR', { showDecimals: true });

  const close = async () => {
    if (phase !== 'page') return onClose();
    if (await confirm({ title: 'Leave the payment page?', message: 'If you have already paid, we will check with the bank and update your balance.', confirmLabel: 'Leave', cancelLabel: 'Keep paying' })) void check();
  };
  const onRequest = ({ url }: { url: string }): boolean => {
    const step = nextStep(url, RETURN_URL);
    if (step === 'return') void check();
    if (step === 'upi') Linking.openURL(url).catch(() => toast.error('That UPI app is not installed on this phone.'));
    return step === 'load';
  };

  const footer = phase === 'amount' ? <Button flex size="lg" icon={Lock} title={amount ? `Pay ${rupees}` : 'Continue to payment'} disabled={!(amount > 0) || tooLow || Platform.OS === 'web'} onPress={() => void start(amount)} />
    : phase === 'paid' ? <Button flex size="lg" title="Done" onPress={onClose} />
      : phase === 'pending' ? <><Button flex variant="outline" title="Close" onPress={onClose} /><Button flex title="Check again" onPress={() => void check()} /></>
        : phase === 'failed' || phase === 'error' ? <><Button flex variant="outline" title="Close" onPress={onClose} /><Button flex title="Try again" onPress={again} /></>
          : undefined;
  const result = phase in RESULT ? RESULT[phase as keyof typeof RESULT] : null;

  return (
    <Sheet open={!!request} onClose={() => void close()} tall locked={phase === 'starting' || phase === 'checking'} scroll={phase !== 'page'} title={shown?.campaignId ? 'Fund campaign' : 'Add money'} subtitle={shown?.title || 'Paid securely through Cashfree'} footer={footer}>
      {phase === 'amount' ? (
        <>
          {fixed ? <InfoRow label="Amount to pay" value={rupees} strong /> : (
            <>
              <Input label="Amount" required prefix="₹" value={text} onChangeText={(value) => setText(value.replace(/[^\d]/g, '').slice(0, 8))} keyboardType="number-pad" placeholder="e.g. 5000" hint={`Minimum ₹${MIN_TOPUP}`} error={tooLow ? `The minimum is ₹${MIN_TOPUP}` : undefined} />
              <Row wrap>{PRESETS.map((value) => <Chip key={value} label={formatCurrency(value, 'INR')} selected={amount === value} onPress={() => setText(String(value))} />)}</Row>
            </>
          )}
          <Notice tone="blue" icon={Lock}>You choose UPI, card or net banking on Cashfree’s own page. Zerify never sees your card number or PIN.</Notice>
          {Platform.OS === 'web' ? <Notice tone="amber">Payments open in the phone app only.</Notice> : null}
        </>
      ) : phase === 'page' && order?.paymentSessionId ? (
        <WebView
          source={{ html: checkoutPage(order.paymentSessionId, IS_SANDBOX ? 'sandbox' : 'production'), baseUrl: RETURN_URL.split('/dashboard')[0] }}
          originWhitelist={['*']}
          onShouldStartLoadWithRequest={onRequest}
          onMessage={({ nativeEvent }) => { if (nativeEvent.data === 'error') fail('Cashfree could not open the payment page. You have not been charged.'); }}
          onError={() => { void check(); }}
          startInLoadingState
          renderLoading={() => <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card }}><ActivityIndicator color={colors.accent} /></View>}
          setSupportMultipleWindows={false}
          style={{ flex: 1, backgroundColor: colors.card }}
        />
      ) : (
        <Stack gap={space.md} style={{ minHeight: 260, alignItems: 'center', justifyContent: 'center' }} accessibilityLiveRegion="polite">
          {result ? <IconTile icon={result.icon} tone={result.tone} size={64} /> : <View style={{ height: 64, justifyContent: 'center' }}><ActivityIndicator size="large" color={colors.accent} /></View>}
          <Text size={19} weight="extrabold" align="center">{result?.title || (phase === 'starting' ? 'Opening the payment page…' : 'Confirming your payment…')}</Text>
          <Text size={13.5} color="muted" align="center">
            {phase === 'paid' ? `${rupees} ${shown?.campaignId ? 'now funds this campaign.' : 'was added to your wallet.'}`
              : phase === 'pending' ? 'The bank has not confirmed this payment yet. Do not pay again. Your balance updates as soon as it is confirmed.'
                : problem && result ? problem : 'This takes a few seconds. Please keep the app open.'}
          </Text>
        </Stack>
      )}
    </Sheet>
  );
}

/** Shown wherever live payments are not switched on yet, as on the website. */
export const PaymentsNotice = () => (IS_SANDBOX ? null : <Notice tone="amber" title="Payments are being set up">Some payment features may not be available yet. Your balances and history below are up to date.</Notice>);
