# Social OAuth encryption uses a public fallback key

Status: Resolved; verification recorded
Priority: P1

## Problem and evidence

getSecretKey falls back to a hardcoded string if no secrets are configured; OAuth state and tokens become forgeable/decryptable with that key.

## Required behavior

Require SOCIAL_ENCRYPTION_SECRET or the configured JWT_SECRET; fail closed if both are absent. Preserve decryption with existing configured keys.

## Acceptance and verification

Crypto round-trip tests pass with configuration and missing configuration fails.


## Implementation and verification result

social.service.spec.ts verifies missing encryption configuration fails closed and configured token/state round trips succeed.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
