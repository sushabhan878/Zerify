# Handlebars: JavaScript Injection via Own Property Check Bypass

Status: Resolved — advisory absent from current audit
Priority: P1

## Problem and evidence

The npm audit baseline on 2026-11-04 reports critical severity for handlebars, with vulnerable ranges >=3.0.0 <=4.7.9. Advisory: [GHSA-p8wg-vrv2-v86f](https://github.com/advisories/GHSA-p8wg-vrv2-v86f).

Affected installed paths: `node_modules/handlebars`.

## Required behavior

Install a compatible patched dependency or remove the unused vulnerable dependency. Preserve application behavior and use explicit, reviewed upgrades for major version changes.

## Acceptance and verification

The advisory is absent from a fresh npm audit report. Relevant typechecks, lint, unit tests and production builds pass after the dependency change.

## Verification result

This advisory is absent from [the current dependency audit](reports/dependency-current.json) after compatible upgrades, explicit patched pins and framework updates.
