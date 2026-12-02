# fast-uri vulnerable to improper path equivalence in relative reference normalization

Status: Resolved — advisory absent from current audit
Priority: P2

## Problem and evidence

The npm audit baseline on 2026-11-04 reports low severity for fast-uri, with vulnerable ranges >=3.0.0 <3.1.9. Advisory: [GHSA-xhq7-xmqj-769h](https://github.com/advisories/GHSA-xhq7-xmqj-769h).

Affected installed paths: `node_modules/fast-uri`.

## Required behavior

Install a compatible patched dependency or remove the unused vulnerable dependency. Preserve application behavior and use explicit, reviewed upgrades for major version changes.

## Acceptance and verification

The advisory is absent from a fresh npm audit report. Relevant typechecks, lint, unit tests and production builds pass after the dependency change.

## Verification result

This advisory is absent from [the current dependency audit](reports/dependency-current.json) after compatible upgrades, explicit patched pins and framework updates.
