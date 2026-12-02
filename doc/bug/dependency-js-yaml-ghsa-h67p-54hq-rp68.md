# JS-YAML: Quadratic-complexity DoS in merge key handling via repeated aliases

Status: Resolved — advisory absent from current audit
Priority: P2

## Problem and evidence

The npm audit baseline on 2026-11-04 reports moderate severity for js-yaml, with vulnerable ranges >=4.0.0 <=4.1.1. Advisory: [GHSA-h67p-54hq-rp68](https://github.com/advisories/GHSA-h67p-54hq-rp68).

Affected installed paths: `node_modules/@istanbuljs/load-nyc-config/node_modules/js-yaml`, `node_modules/@nestjs/swagger/node_modules/js-yaml`, `node_modules/js-yaml`.

## Required behavior

Install a compatible patched dependency or remove the unused vulnerable dependency. Preserve application behavior and use explicit, reviewed upgrades for major version changes.

## Acceptance and verification

The advisory is absent from a fresh npm audit report. Relevant typechecks, lint, unit tests and production builds pass after the dependency change.

## Verification result

This advisory is absent from [the current dependency audit](reports/dependency-current.json) after compatible upgrades, explicit patched pins and framework updates.
