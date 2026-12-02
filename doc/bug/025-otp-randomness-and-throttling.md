# Email OTP and login endpoints lack brute-force protection

Status: Resolved; verification recorded
Priority: P1

## Problem and evidence

OTP codes use Math.random and the backend installs no rate limits on OTP generation, OTP verification or password/Google login.

## Required behavior

Use crypto.randomInt for six-digit codes and bounded per-IP middleware for verification and login attempts with explicit limits and standard retry headers.

## Acceptance and verification

Relevant focused checks and full frontend typecheck/lint/build pass. Security behavior receives regression coverage where practical.


## Implementation and verification result

auth-rate-limits.spec.ts exercises repeated OTP guesses through a local HTTP server and checks 429 plus Retry-After; codes use crypto.randomInt.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
