# Multer vulnerable to Denial of Service via resource exhaustion

Status: Resolved — advisory absent from current audit
Priority: P1

## Problem and evidence

The npm audit baseline on 2026-11-04 reports high severity for multer, with vulnerable ranges <2.1.0. Advisory: [GHSA-v52c-386h-88mc](https://github.com/advisories/GHSA-v52c-386h-88mc).

Affected installed paths: `node_modules/multer`.

## Required behavior

Install a compatible patched dependency or remove the unused vulnerable dependency. Preserve application behavior and use explicit, reviewed upgrades for major version changes.

## Acceptance and verification

The advisory is absent from a fresh npm audit report. Relevant typechecks, lint, unit tests and production builds pass after the dependency change.

## Verification result

This advisory is absent from [the current dependency audit](reports/dependency-current.json) after compatible upgrades, explicit patched pins and framework updates.
