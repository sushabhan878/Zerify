# Next.js has a Denial of Service in the Image Optimization API

Status: Resolved — advisory absent from current audit
Priority: P2

## Problem and evidence

The npm audit baseline on 2026-11-04 reports moderate severity for next, with vulnerable ranges >=10.0.0 <15.5.16. Advisory: [GHSA-h64f-5h5j-jqjh](https://github.com/advisories/GHSA-h64f-5h5j-jqjh).

Affected installed paths: `node_modules/next`.

## Required behavior

Install a compatible patched dependency or remove the unused vulnerable dependency. Preserve application behavior and use explicit, reviewed upgrades for major version changes.

## Acceptance and verification

The advisory is absent from a fresh npm audit report. Relevant typechecks, lint, unit tests and production builds pass after the dependency change.

## Verification result

This advisory is absent from [the current dependency audit](reports/dependency-current.json) after compatible upgrades, explicit patched pins and framework updates.
