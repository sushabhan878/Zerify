import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AddMoneyDto } from '../src/modules/payment/dto/add-money.dto';
import { WithdrawMoneyDto } from '../src/modules/payment/dto/withdraw-money.dto';

describe('wallet safety', () => {
  it('rejects non-INR deposits, because the wallet balance is in paise', async () => {
    const errors = await validate(plainToInstance(AddMoneyDto, { amount: 100, currency: 'IDR' }));
    expect(errors.map((e) => e.property)).toContain('currency');
  });

  it('accepts no card details, for deposits or withdrawals', async () => {
    const options = { whitelist: true };
    const card = { cardNumber: '4706131211212123', cardCvv: '123' };
    const deposit = plainToInstance(AddMoneyDto, { amount: 500, paymentMethod: 'card', card });
    expect(await validate(deposit, options)).toEqual([]);
    expect(deposit).not.toHaveProperty('card');

    const withdrawal = plainToInstance(WithdrawMoneyDto, { amount: 500, payoutMethod: 'card', card });
    const errors = await validate(withdrawal, options);
    expect(errors.map((e) => e.property)).toEqual(['payoutMethod']);
    expect(withdrawal).not.toHaveProperty('card');
  });
});
