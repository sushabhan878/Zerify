# Bug 050 — FeeEngine Imbalance, Ledger Account Race, Campaign Settlement & Dispute Resolution Flaws

- **Date**: 2026-12-01
- **Status**: Resolved
- **Priority**: P1 (High — Financial Accounting & Disputes)
- **Affected Files**:
  - [fee-engine.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/payment/fee-engine.service.ts)
  - [ledger.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/payment/ledger.service.ts)
  - [campaign-finance.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/payment/campaign-finance.service.ts)
  - [dispute.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/payment/dispute.service.ts)
  - [payment.repository.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/payment/payment.repository.ts)

## Problem & Evidence

1. **`FeeEngine` Exclusive Tax Accounting Bug**: When `plan.taxInclusive === false`, `FeeEngine.calculate` still computed `platformNetRevenueMinor = totalFeeMinor - taxAmountMinor` even though `taxAmountMinor` had already been subtracted separately from `influencerPayableMinor`, causing components (`influencerPayable + platformNetRevenue + taxAmount`) not to sum back to `baseAmountMinor`.
2. **`LedgerService` Account Uniqueness & `25P02` Abort Bug**: `FinancialAccount` lacks a DB composite unique constraint, and `P2002` catch-and-retry inside an active Postgres `$transaction` puts PostgreSQL into aborted transaction state (`25P02`).
3. **`CampaignFinanceService` Accounting & Locking Defects**:
   - `remainingAmountMinor` calculation omitted `platformFeeMinor` / refunded funds.
   - `settle` used a single static idempotency key per campaign (blocking supplemental settlements) and ignored `refundedAmountMinor`.
   - `attributePayable` lacked validation that the `influencerProfileId` is actually an active participant on the campaign and lacked transactional locking.
4. **`DisputeService` Defects**:
   - When a brand opened a dispute (`payment.campaignId` present, caller has no `influencerProfile`), `dispute.influencerProfileId` was stored as `null`, making `RELEASE_INFLUENCER` and `SPLIT` fail permanently with `BadRequestException` even when participants exist!
   - `SPLIT` computed `half = payment.amountMinor / 2n`, discarding the odd paise (`amountMinor - half`) on odd amounts.
   - `resolve` marked `status: RESOLVED` BEFORE money movement (`refundPayment` / `releaseToInfluencer`), risking inconsistent intermediate visibility and overwriting partial refund state back to `UNDER_REVIEW` on secondary leg failure in `SPLIT`.
   - `findOpenDisputeForPayment` checked only `OPEN`/`UNDER_REVIEW`, excluding `WAITING_FOR_COMPANY`/`WAITING_FOR_INFLUENCER`.

## Possible Problems It Can Cause

- Financial ledger fails double-entry conservation on exclusive tax plans; campaign budgets appear negative or double-settling skips supplemental payments.
- PostgreSQL `25P02` crashes under concurrent account creation (`LedgerService`).
- Admin dispute resolutions (`RELEASE_INFLUENCER` / `SPLIT`) fail whenever a brand opens a dispute, lose paise on odd amounts, or allow refunds/payouts while waiting for party evidence (`WAITING_FOR_*`).

## How to Resolve It

1. In `FeeEngine.calculate`, set `platformNetRevenueMinor = plan.taxInclusive ? totalFeeMinor - taxAmountMinor : totalFeeMinor` so conservation always holds (`influencerPayableMinor + platformNetRevenueMinor + taxAmountMinor === baseAmountMinor`).
2. In `LedgerService`, serialize account creation per `(ownerType, ownerId, accountType, currency)` using `pg_advisory_xact_lock` inside `$transaction` (or safe non-tx retry), avoiding `25P02` aborted transaction recovery, and enforce unique `(ownerType, ownerId, accountType, currency)` in schema/constraints.
3. Fix `CampaignFinanceService` `attributePayable` (verify participant & lock campaign funds inside tx), track `refundedAmountMinor` / platform fees in budget summary, and derive delta settlements idempotently.
4. Fix `DisputeService`: resolve `influencerProfileId` from dto/campaign participants when brand opens a dispute; include `WAITING_FOR_COMPANY`/`WAITING_FOR_INFLUENCER` in open-dispute guards; preserve `remainder = payment.amountMinor - half` in `SPLIT`; execute refund before payout atomically/safely with clear partial failure state instead of blindly resetting after a committed refund.

## Resolution & Verification

- Fixed `FeeEngine` exclusive-tax `platformNetRevenueMinor` conservation, added advisory locks in `PaymentRepository.ensureAccount` to avoid `25P02` concurrent account creation errors, updated `CampaignFinanceService.settle` and `attributePayable` with net unrefunded amounts and participant validation, and updated `DisputeService` to resolve `influencerProfileId` from participants and preserve odd paise remainders in `SPLIT`.
- Verified in `apps/backend/test/payment-security-audit.spec.ts` and `npm --prefix apps/backend test` (`35/35` suites, `302/302` tests).
