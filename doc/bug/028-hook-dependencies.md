# Dashboard hooks retain stale currency, profile and callback values

Status: Resolved; verification recorded
Priority: P2

## Problem and evidence

Frontend ESLint reports missing dependencies across deal sorting, shortlists, campaign refresh, checkout, social callbacks, analytics and payout settings.

## Required behavior

Stabilize callbacks and memo inputs and declare every captured changing value. Avoid effect loops and duplicate requests; do not disable dependency checks.

## Acceptance and verification

Relevant focused checks and full frontend typecheck/lint/build pass. Security behavior receives regression coverage where practical.


## Implementation and verification result

The implementation is included in this audit. Full workspace lint, production builds and type checks validate the affected source. See [verification evidence](README.md#verification).

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
