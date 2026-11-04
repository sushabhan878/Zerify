# Next.js: Unauthenticated Remote Code Execution on windows-hosted servers

Status: Resolved — advisory absent from current audit
Priority: P1

## Problem and evidence

The npm audit baseline on 2026-11-04 reports critical severity for next, with vulnerable ranges >=13.4.0 <15.5.24. Advisory: [GHSA-p293-qw3h-jr36](https://github.com/advisories/GHSA-p293-qw3h-jr36).

Affected installed paths: `node_modules/next`.

## Required behavior

Install a compatible patched dependency or remove the unused vulnerable dependency. Preserve application behavior and use explicit, reviewed upgrades for major version changes.

## Acceptance and verification

The advisory is absent from a fresh npm audit report. Relevant typechecks, lint, unit tests and production builds pass after the dependency change.

## Verification result

This advisory is absent from [the current dependency audit](reports/dependency-current.json) after compatible upgrades, explicit patched pins and framework updates.
