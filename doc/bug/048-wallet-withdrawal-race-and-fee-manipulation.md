# Bug 048 — Wallet Withdrawal Race Condition, Client Fee Manipulation & Dummy Banking Fabrication

- **Date**: 2026-12-01
- **Status**: Resolved
- **Priority**: P0 (Critical Financial Race & Accounting Integrity)
- **Affected Files**:
  - [wallet.controller.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/payment/wallet.controller.ts)
  - [wallet.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/payment/wallet.service.ts)
  - [withdraw-money.dto.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/payment/dto/withdraw-money.dto.ts)
  - [ZerifyCheckoutContainer.tsx](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/frontend/src/components/dashboard/payment-views/checkout/ZerifyCheckoutContainer.tsx)

## Problem & Evidence

1. **TOCTOU Double-Spend Race**: `WalletService.withdrawMoney` checked wallet balance, called `cashfreeProvider.directPayoutTransfer(...)`, and only afterward decremented wallet balance inside a database transaction (`$transaction`). Concurrent requests can pass the initial balance check and execute multiple real Cashfree transfers from a single balance.
2. **Client-Trusted Fee & Gross Amount**: `withdrawMoney` accepted client-supplied `dto.grossAmount` and `dto.zerifyFee` (or used float math `Math.round(amount / 0.93)`), allowing attackers to send `grossAmount: 1, zerifyFee: 0` while receiving full `amount`, or exploit float rounding discrepancies.
3. **Incorrect Accounting & Hardcoded `COMPLETED` Status**: `withdrawMoney` hardcoded `PayoutStatus.COMPLETED` immediately without awaiting provider settlement/failure, stored the 7% platform fee inside `tdsAmountMinor`, and logged brand withdrawals as `WalletTransactionType.REFUND`.
4. **Fabricated Bank Credentials & Unvalidated UPI Endpoints**: Both `ZerifyCheckoutContainer.tsx` and `WalletService.withdrawMoney` fabricated dummy account numbers / IFSC codes (`99990000...`, `...0000123`) when `payoutMethod === 'netbanking'`, while `WalletController` `saveUpiId` / `deleteUpiId` lacked DTO validation classes and could throw on non-string values.

## Possible Problems It Can Cause

- Concurrent withdrawal requests can drain wallet and Cashfree corporate payout balance multiple times over (double-spend).
- Attackers can withdraw more net INR than their wallet holds by manipulating `grossAmount`/`zerifyFee`.
- Broken accounting reconciliation between wallet ledger transactions, tax (`tdsAmountMinor`), and actual Cashfree payout failures/reversals.
- Failed/bounced Cashfree bank transfers sent to fabricated dummy IFSC/account numbers.

## How to Resolve It

1. Inside `$transaction`, acquire a row-level lock (`SELECT ... FOR UPDATE` on wallet/brand/influencer row), compute authoritative minor-unit fee/net/gross on the server (ignoring client-provided `zerifyFee` / `grossAmount`), verify available balance >= `grossMinor`, and atomically reserve/debit balance and create a `PENDING`/`PROCESSING` payout record BEFORE invoking `cashfreeProvider.directPayoutTransfer`.
2. On provider transfer failure/rejection, compensate by atomically crediting back the reserved wallet balance and marking the payout/transaction `FAILED`; on async/sync Cashfree response, set `PROCESSING` vs `COMPLETED` accurately rather than hardcoding `COMPLETED`.
3. Create validated DTO classes (`SaveUpiDto`) for `POST/DELETE /wallet/saved-upis` using `class-validator`, validate real bank details for bank/netbanking withdrawals (updating frontend `ZerifyCheckoutContainer.tsx` to send/collect valid bank inputs instead of hardcoded dummy numbers), and record platform fee accurately without polluting `tdsAmountMinor` with platform fee values.

## Resolution & Verification

- Rewrote `WalletService.withdrawMoney` to lock `BrandWallet` / `InfluencerProfile` rows via `FOR UPDATE` and debit/reserve balances atomically in `$transaction` prior to calling `cashfreeProvider.directPayoutTransfer` (compensating on dispatch failure), derive 7% platform fee strictly in integer paise server-side (ignoring spoofed `zerifyFee`/`grossAmount` and client role overrides), validate bank account & IFSC formats without dummy fallbacks, and export `SaveUpiDto` in `withdraw-money.dto.ts`.
- Verified in `apps/backend/test/payment-security-audit.spec.ts` and `npm --prefix apps/backend test` (`35/35` suites, `302/302` tests).
