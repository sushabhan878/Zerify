# Social URL regression test expects an outdated return shape

Status: Resolved; verification recorded
Priority: P2
Discovered: 2026-11-04

## Problem and evidence

The URL normalization test fails solely because the implementation now returns contentType in addition to the documented existing fields.

Affected source: `apps/backend/src/modules/campaign/deliverable-rules.spec.ts`.

## Required behavior

Update the assertion to verify the intended type as part of the complete normalized URL contract.

## Acceptance and verification

Normalization tests pass and still verify canonical URL and manual verification status.

## Scope

Fix this root cause and affected callers. Preserve existing account/campaign data. Unit checks use isolated dependencies; external services are not contacted.


## Implementation and verification result

deliverable-rules.spec.ts verifies the full normalized URL contract including contentType.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
