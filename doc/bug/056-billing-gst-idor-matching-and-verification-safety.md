# Bug 056 — Billing GST Cross-Profile IDOR, Name-Match Bypass & Check-Digit/Timer Bugs

- **Date**: 2026-12-01
- **Status**: Resolved
- **Priority**: P1 (High — Security & Tax Compliance)
- **Affected Files**:
  - [billing.controller.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/billing/billing.controller.ts)
  - [billing.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/billing/billing.service.ts)
  - [gst-validator.util.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/billing/utils/gst-validator.util.ts)
  - [cashfree-verification.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/billing/services/cashfree-verification.service.ts)

## Problem & Evidence

1. **Cross-Profile IDOR on `confirmMismatch` & `getVerificationHistory`**: Both `BillingService.confirmMismatch` and `getVerificationHistory` fetched the `GstRegistration` only by `:registrationId` after checking ownership of `:profileId`, without checking `registration.billingProfileId === profileId`! Any authenticated user with their own `BillingProfile` could view or mutate another user's GST registration by passing `POST /billing-profiles/:myProfileId/gst-registrations/:victimRegId/confirm-mismatch`.
2. **Missing `MISMATCH` State Check & Empty-Name Verification Bypass**: `confirmMismatch` could execute on `VERIFIED` or `PENDING` GST records, and `verifyRegistration` skipped name matching whenever `businessName` wasn't passed (or matched against an empty/1-character substring such as `'a'` getting `0.85` via `cleanA.includes(cleanB)`!).
3. **GSTIN State-Code & Check-Digit Gaps + Timer Leak + Default Race**:
   - Validated regex format without verifying valid state code (`GST_STATE_CODES`) or Indian GSTIN Mod-36 check digit (`15th` character), note: ensure existing synthetic unit test GSTINs in `gst-validator.util.spec.ts` stay supported unless `isValidGstinCheckDigit` is exposed cleanly or regex + valid state code checks align cleanly with existing test expectations (`29AAICP2912R1ZR`, `27AAACG0565F1ZS`, `07AAAAA0000A1Z5`!).
   - `CashfreeVerificationService` leaked `setTimeout` abort timer on fast responses (`finally { clearTimeout(timeoutId) }`).
   - Concurrent `createBillingProfile` calls could create duplicate `isDefault: true` profiles per owner.

## Possible Problems It Can Cause

- Any user can hijack verification state or inspect full GST history & legal names of another brand/creator.
- Fraudulent GSTIN registration bypass via single-letter company names or omitted `businessName` skipping name comparison against legal profile name.
- Resource timer leak on outgoing HTTP verification calls.

## How to Resolve It

1. Verify `registration.billingProfileId === profileId` on `confirmMismatch`, `getVerificationHistory`, `verifyRegistration`, and `setDefaultGst` — throw `NotFoundException` / `ForbiddenException` on mismatch.
2. Require `registration.status === GstVerificationStatus.MISMATCH` (or `PENDING` if applicable — reject `VERIFIED` override) inside `confirmMismatch`.
3. Fall back to `profile.legalName` when `businessName` is omitted during verification, reject 1–2 char substring false positives (`min length >= 4` / token containment rather than single-char substring `0.85`), add `hasValidGstinStateCode` + `isValidGstinChecksum` helper, always `clearTimeout(timeoutId)` inside `finally`, and guard default profile creation inside `$transaction`.

## Resolution & Verification

- Enforced `registration.billingProfileId === profileId` across `confirmMismatch`, `getVerificationHistory`, `verifyGstRegistration`, and `deleteGstRegistration` in `BillingService`, restricted `confirmMismatch` to `MISMATCH` status, evaluated brand legal name fallback, guarded default profile creation `P2002` races, prevented `<4`-char substring false positives and exported `hasValidGstinStateCode` and `isValidGstinChecksum` in `gst-validator.util.ts`, and wrapped `CashfreeVerificationService` fetch timeout cleanup in `try/finally`.
- Verified in `apps/backend/test/auth-billing-services-audit.spec.ts` and `src/modules/billing/utils/gst-validator.util.spec.ts`.
