# Checkout silently switches unauthenticated users to a hardcoded brand JWT

Status: Resolved; verification recorded
Priority: P1

## Problem and evidence

ZerifyCheckoutContainer.getAuthToken contains a complete fallback JWT and stores it as the current session outside production.

## Required behavior

Remove embedded credentials and refuse unauthenticated payment actions with the existing login-required message.

## Acceptance and verification

Relevant focused checks and full frontend typecheck/lint/build pass. Security behavior receives regression coverage where practical.


## Implementation and verification result

The implementation is included in this audit. Full workspace lint, production builds and type checks validate the affected source. See [verification evidence](README.md#verification).

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
