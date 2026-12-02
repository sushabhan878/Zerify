# Accepting an offer can exceed campaign capacity and regress campaign state

Status: Resolved; verification recorded
Priority: P1

## Problem and evidence

acceptOfferAndCreateParticipant locks the campaign but does not recheck pending offer status or capacity, and always writes campaign status FILLING even when it was ACTIVE.

## Required behavior

Under the campaign lock, validate offer/application eligibility and response deadline, enforce maximum capacity, preserve ACTIVE state and respect autoCloseWhenFilled. Use Neon-appropriate transaction timeouts.

## Acceptance and verification

Add regression coverage for the boundary and preserve authorized user flows. Relevant checks, typechecks and builds pass.


## Implementation and verification result

offer-acceptance.spec.ts covers capacity, terminal/expired offers and preservation of ACTIVE campaign state.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
