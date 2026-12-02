# Existing database seeds use removed Prisma fields

Status: Resolved; verification recorded
Priority: P2

## Problem and evidence

Typechecking prisma seed files reports an obsolete InfluencerProfile.platform field in seed.ts and a removed DemographicType export and socialAccount.demographics relation in seed-fake-influencers.ts.

## Required behavior

Use the current schema: store platforms on social accounts and map old audience fixtures into normalized age, gender and country relations. Seed scripts must typecheck without running writes against the configured database during verification.

## Acceptance and verification

All Prisma TypeScript seed files compile against the generated client, and existing fixture content remains represented.

## Implementation and verification result

All four Prisma TypeScript seed files compile; prisma validate passes. Seeds were not executed during this audit.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
