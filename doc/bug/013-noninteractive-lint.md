# Monorepo lint stops at missing landing-page ESLint configuration

Status: Resolved; verification recorded
Priority: P1
Discovered: 2026-11-04

## Problem and evidence

npm run lint triggers the interactive Next ESLint setup prompt and exits with failure.

Affected source: `apps/landing-page`.

## Required behavior

Add an explicit Next ESLint configuration and resolve confirmed lint errors throughout workspace checks.

## Acceptance and verification

Root npm run lint completes without interactive input.

## Scope

Fix this root cause and affected callers. Preserve existing account/campaign data. Unit checks use isolated dependencies; external services are not contacted.


## Implementation and verification result

The implementation is included in this audit. Full workspace lint, production builds and type checks validate the affected source. See [verification evidence](README.md#verification).

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
