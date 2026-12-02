# fast-uri vulnerable to URI scheme spoofing via percent-encoded scheme decoding

Status: Resolved — advisory absent from current audit
Priority: P2

## Problem and evidence

The npm audit baseline on 2026-11-04 reports moderate severity for fast-uri, with vulnerable ranges >=3.0.0 <3.1.9. Advisory: [GHSA-w74x-v6f9-j3xg](https://github.com/advisories/GHSA-w74x-v6f9-j3xg).

Affected installed paths: `node_modules/fast-uri`.

## Required behavior

Install a compatible patched dependency or remove the unused vulnerable dependency. Preserve application behavior and use explicit, reviewed upgrades for major version changes.

## Acceptance and verification

The advisory is absent from a fresh npm audit report. Relevant typechecks, lint, unit tests and production builds pass after the dependency change.

## Verification result

This advisory is absent from [the current dependency audit](reports/dependency-current.json) after compatible upgrades, explicit patched pins and framework updates.
