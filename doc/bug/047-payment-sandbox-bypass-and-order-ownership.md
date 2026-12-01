# Bug 047 — Payment Sandbox Backdoor (`dep-` / `success`), Missing Order Ownership Guard & Unrestricted Self-Refund

- **Date**: 2026-12-01
- **Status**: Resolved
- **Priority**: P0 (Critical Financial Security)
- **Affected Files**:
  - [payment.controller.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/payment/payment.controller.ts)
  - [payment.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/payment/payment.service.ts)
  - [ZerifyCheckoutContainer.tsx](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/frontend/src/components/dashboard/payment-views/checkout/ZerifyCheckoutContainer.tsx)

## Problem & Evidence

1. **Free Deposit / Payment Backdoor**: `PaymentService.syncPaymentStatus` auto-marked any payment with `idempotencyKey?.startsWith('dep-')` or `upiId?.includes('success')` as `PaymentStatus.SUCCESSFUL` whenever `CASHFREE_ENVIRONMENT !== 'production'` — even if `CASHFREE_ENVIRONMENT` was unset/misconfigured — and the frontend `ZerifyCheckoutContainer.tsx:484` prefixes every deposit `idempotencyKey` with `dep-`! Additionally, `/simulate` paths could execute whenever `NODE_ENV`/`CASHFREE_ENVIRONMENT` wasn't strictly production without an explicit simulation flag.
2. **Campaign Payment Ownership Bypass**: `POST /api/v1/payments/orders` lacked `CampaignBrandGuard`, and `PaymentService.assertCampaignAccess` returned early without failing when `brandProfileId` was falsy — allowing any authenticated user (or influencer) to initiate/verify/tamper with orders on another brand's campaign.
3. **Unrestricted Self-Refund & Race**: `POST /api/v1/payments/:paymentId/refund` used `PaymentOwnerGuard`, allowing a brand to self-refund captured campaign funds even after settlement or payable attribution, without transaction locking (`FOR UPDATE`), while `amount === 0` or missing validation could drain/bypass checks and `applyRefundStatus` lacked valid state transition checks.
4. **Lifecycle Mutation Regression**: `PaymentService.onPaymentSucceeded` could still mutate deleted/cancelled campaigns or non-active participants when processing late payments/webhooks.

## Possible Problems It Can Cause

- **Complete Financial Bypass**: Attackers can credit unlimited fake wallet balances or mark campaign escrow funded without transferring real INR.
- **Unauthorized Campaign Escrow Tampering**: Any logged-in user can create orders against arbitrary campaigns.
- **Double-Spend via Self-Refund**: A brand can trigger concurrent refund requests or refund money already paid out / owed to an influencer.

## How to Resolve It

1. Remove the `idempotencyKey?.startsWith('dep-')` and `upiId?.includes('success')` auto-success backdoors from `PaymentService.syncPaymentStatus`, and gate payment simulation strictly to explicit sandbox/non-production opt-in.
2. Require strict ownership in `assertCampaignAccess` (throw `ForbiddenException` when caller lacks brand ownership unless admin) and reject campaign orders unless the caller owns the campaign's `BrandProfile`.
3. Enforce transactional locking (`FOR UPDATE`), un-settled/un-released escrow capacity checks (`CAMPAIGN_FUNDS` balance vs refund amount), admin authorization or un-allocated payment refund checks, valid `PaymentStatus` transitions in `applyRefundStatus`, and reject non-positive `amount` in refunds.
4. Guard `onPaymentSucceeded` so only `ACTIVE`/`OPEN`/`FILLING`/`PENDING_PAYMENT` (never `DELETED`/`CANCELLED`/`COMPLETED`) campaigns transition cleanly and never reactivate `PARTICIPANT_CANCELLED` participants.
5. Update `ZerifyCheckoutContainer.tsx` to only invoke `/simulate` when sandbox simulation is explicitly active rather than whenever a UPI string contains `"success"`.

## Resolution & Verification

- Enforced non-null brand ownership checks on campaign orders (`PaymentController.createOrder` + `PaymentService.assertCampaignAccess`), removed `dep-` / `upiId` `'success'` auto-success bypasses, gated sandbox payment simulation behind `ALLOW_PAYMENT_SIMULATION === 'true'`, prevented reopening `DELETED`/`CANCELLED`/`COMPLETED` campaigns on late payment capture, and enforced `CAMPAIGN_FUNDS` balance checks, positive refund amounts, and explicit `RefundStatus` transitions (`PENDING`, `PROCESSING`, `COMPLETED`, `FAILED`, `CANCELLED`).
- Verified in `apps/backend/test/payment-security-audit.spec.ts` and full backend Jest run (`35/35` suites, `302/302` tests).
