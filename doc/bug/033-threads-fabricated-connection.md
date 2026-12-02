# Threads OAuth accepts mock codes in production

Status: Resolved; verification recorded
Priority: P1

## Problem and evidence

ThreadsProvider.exchangeCodeAndGetAccounts returns a fabricated profile and tokens for mock_ codes, dev_threads_code, or missing provider credentials without checking the runtime environment.

## Required behavior

All normal OAuth callbacks must exchange a real code with the provider. Reject mock codes and missing configuration rather than creating fabricated connected accounts. Dummy data belongs in the explicit seed workflow.

## Acceptance and verification

Tests reject fabricated code paths and absent configuration before any profile is stored. Real-code behavior remains unchanged.

## Implementation and verification result

The implementation is included in this audit. Full workspace lint, production builds and type checks validate the affected source. See [verification evidence](README.md#verification).

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
