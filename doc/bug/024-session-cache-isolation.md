# Logout leaves account-specific payment and profile caches

Status: Resolved; verification recorded
Priority: P1

## Problem and evidence

DashboardContext removes only zerify_user and zerify_token; alternate token storage and bank/UPI/profile caches survive and can appear for the next account.

## Required behavior

Clear both token aliases/cookies and all account-scoped Zerify profile/payment caches on logout; clear rendered user/profile state. Preserve display preferences.

## Acceptance and verification

Relevant focused checks and full frontend typecheck/lint/build pass. Security behavior receives regression coverage where practical.


## Implementation and verification result

The implementation is included in this audit. Full workspace lint, production builds and type checks validate the affected source. See [verification evidence](README.md#verification).

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
