# Public discovery exposes private profile fields

Status: Resolved; verification recorded
Priority: P1

## Problem and evidence

Brand discovery returns full escrowSetup objects and account email addresses. Creator discovery returns phone numbers, date of birth and account email addresses as part of full profile records.

## Required behavior

Expose only public directory information. Keep the escrow-enabled boolean, public social data and display names; remove billing configuration, private contact fields and birth dates.

## Acceptance and verification

Repository projection tests confirm private fields are absent and public directory cards keep their required fields.

## Implementation and verification result

profile-privacy.spec.ts verifies public directory projections remove private contact and billing information.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
