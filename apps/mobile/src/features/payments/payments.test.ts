import { paymentState } from '@/services/payment.service';
import { checkoutPage, nextStep } from './checkoutPage';
import { NO_DESTINATION, destinationProblem, walletEntry, withdrawalBreakdown, withdrawalProblem } from './money';

jest.mock('@/lib/config', () => ({ API_URL: 'http://api.test', IS_SANDBOX: true, WEB_URL: 'https://web.test' }));

describe('withdrawals', () => {
  it('takes the creator fee in paise and never loses any money', () => {
    expect(withdrawalBreakdown(8500, true)).toEqual({ gross: 8500, fee: 595, net: 7905 });
    expect(withdrawalBreakdown(8500, false)).toEqual({ gross: 8500, fee: 0, net: 8500 });
    for (const rupees of [101, 109, 333, 1999, 12345]) {
      const { gross, fee, net } = withdrawalBreakdown(rupees, true);
      expect(Math.round(fee * 100) + Math.round(net * 100)).toBe(gross * 100);
    }
  });

  it('refuses too little, too much and nothing', () => {
    expect(withdrawalProblem(0, 500, true)).toBe('Enter an amount.');
    expect(withdrawalProblem(501, 500, true)).toMatch(/more than your available balance/);
    expect(withdrawalProblem(107, 500, true)).toMatch(/after the fee/);
    expect(withdrawalProblem(108, 500, true)).toBe('');
    expect(withdrawalProblem(100, 500, false)).toBe('');
  });

  it('checks where the money goes', () => {
    expect(destinationProblem({ ...NO_DESTINATION, upiId: 'nobody' })).toMatch(/valid UPI ID/);
    expect(destinationProblem({ ...NO_DESTINATION, upiId: ' demo@upi ' })).toBe('');
    const bank = { ...NO_DESTINATION, method: 'bank_transfer' as const, accountHolderName: 'Demo', bankName: 'Demo Bank', accountNumber: '000111222', confirm: '000111222', ifscCode: 'DEMO0000001' };
    expect(destinationProblem(bank)).toBe('');
    expect(destinationProblem({ ...bank, confirm: '000111223' })).not.toBe('');
    expect(destinationProblem({ ...bank, ifscCode: 'DEMO' })).not.toBe('');
    // The server accepts 9 to 18 digits.
    for (const accountNumber of ['1'.repeat(8), '1'.repeat(19)]) expect(destinationProblem({ ...bank, accountNumber, confirm: accountNumber })).toMatch(/9 to 18 digits/);
  });

  it('shows a withdrawal as money going out, without internal references', () => {
    expect(walletEntry({ type: 'ADJUSTMENT', amountPaise: '850000', description: 'Withdrawal to UPI [ref_1]' } as never)).toMatchObject({ amount: 8500, out: true, title: 'Withdrawal', detail: 'Withdrawal to UPI' });
    expect(walletEntry({ type: 'TOPUP', amountPaise: '2500000' } as never)).toMatchObject({ amount: 25000, out: false, title: 'Money added' });
  });
});

describe('payment state', () => {
  it('counts only an explicit success as paid', () => {
    expect(['PAID', 'SUCCESSFUL'].map(paymentState)).toEqual(['paid', 'paid']);
    expect(['FAILED', 'CANCELLED', 'EXPIRED'].map(paymentState)).toEqual(['failed', 'failed', 'failed']);
    expect(['PENDING', 'SOMETHING_NEW', '', null, undefined].map(paymentState)).toEqual(Array(5).fill('pending'));
  });
});

describe('checkout page', () => {
  const back = 'https://web.test/dashboard/payments';
  it('returns to the app only for the exact return address', () => {
    expect(nextStep(back, back)).toBe('return');
    expect(nextStep(`${back}?order_id=1`, back)).toBe('return');
    expect(nextStep(`${back}-fake`, back)).toBe('load');
  });

  it('opens UPI apps and blocks unknown schemes', () => {
    expect(nextStep('upi://pay?pa=x', back)).toBe('upi');
    expect(nextStep('https://bank.test', back)).toBe('load');
    expect(nextStep('javascript:alert(1)', back)).toBe('block');
    expect(nextStep('http://bank.test', back)).toBe('block');
  });

  it('cannot be broken out of by the session id', () => {
    expect(checkoutPage('</script><script>x', 'sandbox')).not.toContain('</script><script>x');
  });
});
