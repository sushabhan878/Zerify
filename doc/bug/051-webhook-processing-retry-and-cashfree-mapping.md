# Bug 051 — Webhook Event Mapping, Attempt Tracking, Replay Window & Wallet Amount Validation

- **Date**: 2026-12-01
- **Status**: Resolved
- **Priority**: P1 (High — Reliable Settlement & Security)
- **Affected Files**:
  - [webhook.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/payment/webhook.service.ts)
  - [cashfree.provider.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/payment/providers/cashfree.provider.ts)
  - [wallet.service.ts](file:///c:/Users/susha/OneDrive/Desktop/Zerify/apps/backend/src/modules/payment/wallet.service.ts)

## Problem & Evidence

1. **Duplicate Invalid Hash Collision (`P2002`)**: Invalid/tampered webhooks derived `eventId` deterministically from payload hash without distinguishing invalid retries, causing repeated invalid deliveries to trigger unhandled Prisma `P2002` errors instead of clean `UnauthorizedException` / idempotent rejection.
2. **Stalled Retries & Broken `attempts` Counter**: `WebhookService.process` / `retryStalledEvents` never incremented `attempts` on each execution, preventing `MAX_ATTEMPTS` / `DEAD_LETTER` exhaustion from ever triggering cleanly.
3. **Cashfree Webhook Event Name & Field Mismatches**:
   - Cashfree sends refund webhooks (`REFUND_STATUS_WEBHOOK`) and payout webhooks (`TRANSFER_SUCCESS`, `TRANSFER_FAILED`, `TRANSFER_REVERSED` with `transferId` / `referenceId`), which were not consistently normalized or matched against Zerify payout/refund records (`providerOrderId` / `referenceId`).
4. **Missing Timestamp Replay Window & Unchecked Wallet Topup Amount**: Signature verification did not reject stale `x-webhook-timestamp` headers outside a bounded replay tolerance, and `wallet` topup webhook handling could credit wallet balance without cross-checking the webhook payload amount against `ZerifyPayment.amountMinor` / provider order status.

## Possible Problems It Can Cause

- Real Cashfree refund and payout settlement webhooks fail silently, leaving payouts permanently `PROCESSING` and refunds permanently `PENDING`.
- Poison webhook payloads loop endlessly without hitting `DEAD_LETTER`.
- Attackers replaying old captured webhooks or triggering partial-amount topup confusion.

## How to Resolve It

1. Validate `x-webhook-timestamp` freshness within a bounded window (e.g., ±5–15 minutes) when present, and reject invalid signatures cleanly before durable storage collides (`P2002` safe handling).
2. Normalize Cashfree event types (`PAYMENT_SUCCESS_WEBHOOK`, `REFUND_STATUS_WEBHOOK`, `TRANSFER_SUCCESS`, `TRANSFER_FAILED`, `TRANSFER_REVERSED`, etc.) and extract both `order_id`/`cf_payment_id` and `transfer_id`/`refund_id`/`referenceId` reliably.
3. Atomically increment `attempts` in `WebhookService` and transition to `DEAD_LETTER` once attempts exceed threshold.
4. Verify `amountMinor` matches payment record amount before crediting brand wallet atomically (`creditWalletAtomically`).

## Resolution & Verification

- Enforced 15-minute replay timestamp tolerance in `WebhookService.handleWebhook`, handled duplicate `P2002` unverified telemetry safely, incremented and persisted `attempts` across retries, normalized Cashfree `REFUND_STATUS_WEBHOOK` / `TRANSFER_SUCCESS` / `TRANSFER_FAILED` / `TRANSFER_REVERSED` events, and validated `WalletService.processWebhookPayment`.
- Verified in `apps/backend/test/payment-security-audit.spec.ts` and `src/modules/payment/cashfree.provider.spec.ts` (`35/35` backend suites passing).
