# deepmerge mergeObject() allows prototype poisoning of returned objects

Status: Open — upstream development dependency
Priority: P2

## Problem and evidence

The npm audit baseline on 2026-11-04 reports low severity for deepmerge, with vulnerable ranges >=4.2.0 <=4.3.1. Advisory: [GHSA-gcqx-w48m-w2h4](https://github.com/advisories/GHSA-gcqx-w48m-w2h4).

Affected installed paths: `node_modules/deepmerge`.

## Required behavior

Install a compatible patched dependency or remove the unused vulnerable dependency. Preserve application behavior and use explicit, reviewed upgrades for major version changes.

## Acceptance and verification

The advisory is absent from a fresh npm audit report. Relevant typechecks, lint, unit tests and production builds pass after the dependency change.

## Verification result

This advisory remains in development tooling. The production-only audit reports zero vulnerabilities. A compatible upstream fix is needed; forcing a major API change into legacy consumers would break lint/test tooling. See [audit results](README.md#remaining-upstream-issues).
