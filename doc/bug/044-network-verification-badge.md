# Network marks every brand verified

Status: Resolved; verification recorded
Priority: P2

## Problem and evidence

NetworkService uses isOnboardingCompleted || true for the verified flag, so even an explicitly false value becomes true.

## Required behavior

Preserve the existing verification source but convert its actual boolean value without a truthy fallback.

## Acceptance and verification

The network regression suite verifies that a brand with isOnboardingCompleted=false is returned with verified=false.

## Implementation and verification result

network.service.spec.ts verifies an incomplete brand is returned with verified=false.
