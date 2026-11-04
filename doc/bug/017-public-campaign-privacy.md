# Public campaign details disclose private collaboration records

Status: Resolved; verification recorded
Priority: P0

## Problem and evidence

Unauthenticated GET /campaigns/:id returns the full repository result, including draft/deleted campaigns, applicant contact details, offers, creator deliverables and brand escrow configuration.

## Required behavior

Use optional authenticated identity to return the full management view only to the owner. Public campaign previews expose only published campaign information and public brand fields; private campaign states are hidden. Participating creators retain access to their own collaboration records.

## Acceptance and verification

Tests prove anonymous and unrelated users cannot see applicants, offer amounts, other creators' work or unpublished campaigns, while owners retain the management payload.

## Implementation and verification result

campaign-security.spec.ts verifies public/creator/owner projections and unpublished campaign privacy.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
