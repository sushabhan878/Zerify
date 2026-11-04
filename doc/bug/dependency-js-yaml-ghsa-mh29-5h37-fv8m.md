# js-yaml has prototype pollution in merge (<<)

Status: Resolved — advisory absent from current audit
Priority: P2

## Problem and evidence

The npm audit baseline on 2026-11-04 reports moderate severity for js-yaml, with vulnerable ranges >=4.0.0 <4.1.1. Advisory: [GHSA-mh29-5h37-fv8m](https://github.com/advisories/GHSA-mh29-5h37-fv8m).

Affected installed paths: `node_modules/@istanbuljs/load-nyc-config/node_modules/js-yaml`, `node_modules/@nestjs/swagger/node_modules/js-yaml`, `node_modules/js-yaml`.

## Required behavior

Install a compatible patched dependency or remove the unused vulnerable dependency. Preserve application behavior and use explicit, reviewed upgrades for major version changes.

## Acceptance and verification

The advisory is absent from a fresh npm audit report. Relevant typechecks, lint, unit tests and production builds pass after the dependency change.

## Verification result

This advisory is absent from [the current dependency audit](reports/dependency-current.json) after compatible upgrades, explicit patched pins and framework updates.
