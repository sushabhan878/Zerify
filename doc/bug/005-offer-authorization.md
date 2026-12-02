# Offer read endpoints expose unrelated campaign offers

Status: Resolved; verification recorded
Priority: P0
Discovered: 2026-11-04

## Problem and evidence

getOfferDetails and listOffersForCampaign take no authenticated identity and return arbitrary offers.

Affected source: `apps/backend/src/modules/campaign/offer.service.ts`.

## Required behavior

Require campaign ownership for lists and brand ownership or the assigned creator for offer details.

## Acceptance and verification

Tests deny unrelated users before returning offer data and allow the intended parties.

## Scope

Fix this root cause and affected callers. Preserve existing account/campaign data. Unit checks use isolated dependencies; external services are not contacted.


## Implementation and verification result

campaign-security.spec.ts and api-security.spec.ts cover offer detail/list ownership.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
