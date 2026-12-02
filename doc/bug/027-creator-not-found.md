# Unknown creator profile routes display a different creator

Status: Resolved; verification recorded
Priority: P2

## Problem and evidence

find-influencer/[id]/page.tsx falls back to list[0] when the requested creator ID matches no record.

## Required behavior

Show the existing not-found UI for unmatched identifiers and clear any previous creator while loading a new route.

## Acceptance and verification

Relevant focused checks and full frontend typecheck/lint/build pass. Security behavior receives regression coverage where practical.


## Implementation and verification result

The implementation is included in this audit. Full workspace lint, production builds and type checks validate the affected source. See [verification evidence](README.md#verification).

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
