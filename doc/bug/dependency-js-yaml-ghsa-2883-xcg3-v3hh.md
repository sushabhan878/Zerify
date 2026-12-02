# js-yaml: maxTotalMergeKeys does not limit CPU use for empty merge sources

Status: Resolved — advisory absent from current audit
Priority: P1

## Problem and evidence

The npm audit baseline on 2026-11-04 reports high severity for js-yaml, with vulnerable ranges >=3.0.0 <3.15.2; >=4.0.0 <4.3.2. Advisory: [GHSA-2883-xcg3-v3hh](https://github.com/advisories/GHSA-2883-xcg3-v3hh).

Affected installed paths: `node_modules/@istanbuljs/load-nyc-config/node_modules/js-yaml`, `node_modules/@nestjs/swagger/node_modules/js-yaml`, `node_modules/js-yaml`.

## Required behavior

Install a compatible patched dependency or remove the unused vulnerable dependency. Preserve application behavior and use explicit, reviewed upgrades for major version changes.

## Acceptance and verification

The advisory is absent from a fresh npm audit report. Relevant typechecks, lint, unit tests and production builds pass after the dependency change.

## Verification result

This advisory is absent from [the current dependency audit](reports/dependency-current.json) after compatible upgrades, explicit patched pins and framework updates.
