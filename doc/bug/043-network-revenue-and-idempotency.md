# Network views inflate completed deals and treat agreed fees as paid revenue

Status: Resolved; verification recorded
Priority: P1

## Problem and evidence

Every getMyNetwork call syncs completed participants by incrementing totalDeals and totalPaid again. The amount is the agreed campaign fee rather than a completed payout, and both API and frontend assume every amount is USD. Page refreshes therefore inflate totals and can show unpaid work as revenue.

## Required behavior

Rebuild deal counts deterministically from completed assignments. Derive paid revenue only from COMPLETED payout records and keep currency amounts separate. Convert each currency explicitly when calculating frontend KPI totals. Completion alone must not increase paid balances.

## Acceptance and verification

Repeated network reads preserve the same deal count, completed-but-unpaid work shows zero paid revenue, mixed-currency payouts retain their source currencies, and no payment or ledger record is fabricated.

## Implementation and verification result

network.service.spec.ts verifies stable counts across repeated reads, zero unpaid revenue, explicit source currencies and preserved preferred tags. Frontend converts each currency before summing KPI revenue.
