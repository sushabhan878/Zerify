# Regenerated lockfile omits non-Windows Next compiler packages

Status: Resolved; verification recorded
Priority: P2

## Problem and evidence

After dependency upgrades, npm regenerates the lockfile from installed Windows packages and omits seven optional SWC targets. Next then tries to patch the lockfile from individual app directories and incorrectly selects a globally installed Yarn, logging package-manager errors during builds.

## Required behavior

Retain all optional compiler packages and their registry integrity metadata in the root lockfile. Invoke Next's own repair routine from the monorepo root so registry detection uses npm. Cross-platform installs must remain reproducible.

## Acceptance and verification

The lockfile contains all eight Next compiler targets and root production builds complete without SWC lockfile repair or package-manager errors.

## Implementation and verification result

The root lockfile contains all eight platform-specific SWC targets; Next's own repair routine populated registry integrity metadata.

See [test evidence](reports/backend-tests.json) and the [audit summary](README.md) for the complete check results.
