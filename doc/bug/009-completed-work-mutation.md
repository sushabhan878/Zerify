# Closed campaigns and collaborations accept new submissions

Status: Resolved; verification recorded
Priority: P1
Discovered: 2026-11-04

## Problem and evidence

assertActive includes completed campaigns and participants, allowing creator submissions into closed work.

Affected source: `apps/backend/src/modules/campaign/deliverable-access.service.ts`.

## Required behavior

Block submissions and ordinary mutations for completed work; retain only narrowly scoped brand publication verification if needed.

## Acceptance and verification

Existing completed participant/campaign mutation tests pass without weakening ownership checks.

## Scope

Fix this root cause and affected callers. Preserve existing account/campaign data. Unit checks use isolated dependencies; external services are not contacted.


## Implementation and verification result

deliverable-workflow.service.spec.ts rejects creator mutations for completed assignments and closed campaigns.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
