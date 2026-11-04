# Axios: Denial of Service via Unhandled 'error' Event in HTTP/2 ClientHttp2Session Initialization

Status: Resolved — advisory absent from current audit
Priority: P1

## Problem and evidence

The npm audit baseline on 2026-11-04 reports high severity for axios, with vulnerable ranges >=1.13.0 <1.20.0. Advisory: [GHSA-542g-h47m-68v8](https://github.com/advisories/GHSA-542g-h47m-68v8).

Affected installed paths: `node_modules/axios`.

## Required behavior

Install a compatible patched dependency or remove the unused vulnerable dependency. Preserve application behavior and use explicit, reviewed upgrades for major version changes.

## Acceptance and verification

The advisory is absent from a fresh npm audit report. Relevant typechecks, lint, unit tests and production builds pass after the dependency change.

## Verification result

This advisory is absent from [the current dependency audit](reports/dependency-current.json) after compatible upgrades, explicit patched pins and framework updates.
