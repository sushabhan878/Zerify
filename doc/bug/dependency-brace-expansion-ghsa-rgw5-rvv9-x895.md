# brace-expansion: DoS via unbounded intermediate arrays, bypassing the CVE-2026-14257 mitigation

Status: Resolved — advisory absent from current audit
Priority: P1

## Problem and evidence

The npm audit baseline on 2026-11-04 reports high severity for brace-expansion, with vulnerable ranges >=2.0.0 <2.1.4; <1.1.18. Advisory: [GHSA-rgw5-rvv9-x895](https://github.com/advisories/GHSA-rgw5-rvv9-x895).

Affected installed paths: `node_modules/@jest/reporters/node_modules/brace-expansion`, `node_modules/@nestjs/cli/node_modules/brace-expansion`, `node_modules/@next/eslint-plugin-next/node_modules/brace-expansion`, `node_modules/@typescript-eslint/typescript-estree/node_modules/brace-expansion`, `node_modules/brace-expansion`, `node_modules/editorconfig/node_modules/brace-expansion`, `node_modules/jest-config/node_modules/brace-expansion`, `node_modules/jest-runtime/node_modules/brace-expansion`, `node_modules/js-beautify/node_modules/brace-expansion`.

## Required behavior

Install a compatible patched dependency or remove the unused vulnerable dependency. Preserve application behavior and use explicit, reviewed upgrades for major version changes.

## Acceptance and verification

The advisory is absent from a fresh npm audit report. Relevant typechecks, lint, unit tests and production builds pass after the dependency change.

## Verification result

This advisory is absent from [the current dependency audit](reports/dependency-current.json) after compatible upgrades, explicit patched pins and framework updates.
