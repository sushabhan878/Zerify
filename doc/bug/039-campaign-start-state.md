# Starting a campaign reopens completed work and touches cancelled creators

Status: Resolved; verification recorded
Priority: P1

## Problem and evidence

CampaignService.startCampaign only rejects DELETED and CANCELLED, so DRAFT and COMPLETED campaigns can become ACTIVE. Its deliverable update selects every participant, including cancelled ones.

## Required behavior

Under a campaign lock, start only published OPEN/FILLING or PAUSED campaigns. Treat ACTIVE as an idempotent no-op, reject other states, and advance deliverables only for active assignments.

## Acceptance and verification

Tests prove completed/draft work stays closed and cancelled creators retain their deliverable states when a campaign starts.

## Implementation and verification result

campaign-security.spec.ts rejects closed/draft starts and restricts deliverable activation to active assignments.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
