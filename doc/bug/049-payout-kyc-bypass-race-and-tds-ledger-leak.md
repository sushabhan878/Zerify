# Bug 049 — Payout KYC Self-Verification Bypass, Concurrent Drain, `amount: 0` Bypass & TDS Ledger Leak

- **Date**: 2026-12-01
- **Status**: Resolved
- **Priority**: P0 (Critical Financial & Compliance)
- **Affected Files**:
  - [payouts.dto.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/payment/dto/payouts.dto.ts)
  - [payout.controller.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/payment/payout.controller.ts)
  - [payout.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/payment/payout.service.ts)
  - [ledger.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/payment/ledger.service.ts)
  - [LinkPayoutCredentialsModal.tsx](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/frontend/src/components/dashboard/payment-views/LinkPayoutCredentialsModal.tsx)

## Problem & Evidence

1. **Client Self-KYC / Beneficiary Activation Bypass**: `UpsertBeneficiaryDto` and `PayoutService.upsertBeneficiary` permitted callers to directly pass `kycStatus: 'VERIFIED'`, `beneficiaryStatus: 'ACTIVE'`, and arbitrary `providerBeneficiaryId` (as also sent by `LinkPayoutCredentialsModal.tsx:120-121`). Any creator could self-verify KYC and bypass onboarding checks.
2. **Non-Atomic Balance Check Before Dispatch**: `PayoutService.createPayout` read payable balance before creating or dispatching the payout, allowing concurrent payout requests to over-draw `INFLUENCER_PAYABLE`.
3. **`amount === 0` Full-Balance Drain & Client TDS Override**: Passing `amount: 0` fell back to draining the entire payable balance (`!dto.amount ? payable : ...`), and `createPayout` trusted arbitrary client `tdsPercent` (`0` to `100`) even for non-admin callers.
4. **TDS Ledger Conservation Leak & Status Handling Flaws**: When deducting TDS (`tdsAmountMinor`), `LedgerService.recordPayoutInitiated` only debited `netAmountMinor` from `INFLUENCER_PAYABLE` (leaving `tdsAmountMinor` still spendable in `INFLUENCER_PAYABLE`!), mapped Cashfree `PENDING` immediately to `PROCESSING` without failure reversal when a transfer fails, and left `PENDING` payouts stuck if `dispatch` threw.

## Possible Problems It Can Cause

- Compliance breach: unverified/fraudulent bank accounts self-marked `VERIFIED` and paid out without verification.
- Creators withdrawing withheld TDS tax money repeatedly because `tdsAmountMinor` was never debited from `INFLUENCER_PAYABLE`.
- Concurrent requests withdrawing more than the creator's earned balance, or accidental `amount: 0` draining entire balances.
- Stranded `PENDING`/`PROCESSING` payouts that lock or leak balances when Cashfree rejects a transfer.

## How to Resolve It

1. Ignore client-supplied `kycStatus`, `beneficiaryStatus`, and `providerBeneficiaryId` in non-admin `upsertBeneficiary`; derive beneficiary verification status strictly from server-side Cashfree verification or admin approval (keeping DTO compatibility while stripping untrusted client values; also update `LinkPayoutCredentialsModal.tsx` not to assert `'VERIFIED'`). Add an admin verification endpoint if needed for manual KYC review.
2. In `PayoutService.createPayout`, reject `amount !== undefined && amount <= 0` with `BadRequestException`, lock server-side `DEFAULT_TDS_PERCENT` unless caller is admin, wrap balance verification + `PENDING` payout + ledger entry (`debit netAmountMinor + tdsAmountMinor from INFLUENCER_PAYABLE`, `credit tdsAmountMinor to TAX_PAYABLE`) atomically inside `$transaction` with `FOR UPDATE` locking on the influencer profile row before calling the Cashfree provider.
3. Properly handle Cashfree `PENDING` vs `PROCESSING` vs `FAILED`: compensate/reverse both `PENDING`/`PROCESSING` payout failure and dispatch exceptions cleanly via compensating `LedgerTransaction` + `FAILED` status update.

## Resolution & Verification

- Ignored untrusted client `kycStatus`/`beneficiaryStatus`/`providerBeneficiaryId` during `PayoutService.upsertBeneficiary`, blocked non-admin `tdsPercent` overrides in `PayoutController.createPayout`, rejected `amount <= 0` payout requests, reserved `net + tds` against `INFLUENCER_PAYABLE` under transaction lock before dispatch, reversed ledger holds on dispatch failures and webhooks, and used `grossAmountMinor` for payout completion accounting.
- Verified in `apps/backend/test/payment-security-audit.spec.ts` and `npm --prefix apps/backend test` (`35/35` suites, `302/302` tests).
