# follow-redirects array-form headers bypass cross-origin credential stripping

Status: Resolved — advisory absent from current audit
Priority: P1

## Problem and evidence

The npm audit baseline on 2026-11-04 reports high severity for follow-redirects, with vulnerable ranges >=1.16.0 <1.16.1. Advisory: [GHSA-q3jh-wrc6-jgq8](https://github.com/advisories/GHSA-q3jh-wrc6-jgq8).

Affected installed paths: `node_modules/follow-redirects`.

## Required behavior

Install a compatible patched dependency or remove the unused vulnerable dependency. Preserve application behavior and use explicit, reviewed upgrades for major version changes.

## Acceptance and verification

The advisory is absent from a fresh npm audit report. Relevant typechecks, lint, unit tests and production builds pass after the dependency change.

## Verification result

This advisory is absent from [the current dependency audit](reports/dependency-current.json) after compatible upgrades, explicit patched pins and framework updates.
