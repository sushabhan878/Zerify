# brace-expansion: Quadratic-time expansion of the `{a},b}` rewrite causes CPU denial of service

Status: Resolved — advisory absent from current audit
Priority: P2

## Problem and evidence

The npm audit baseline on 2026-11-04 reports moderate severity for brace-expansion, with vulnerable ranges <1.1.21; >=2.0.0 <2.1.7. Advisory: [GHSA-q2hr-2g5m-vwhr](https://github.com/advisories/GHSA-q2hr-2g5m-vwhr).

Affected installed paths: `node_modules/@jest/reporters/node_modules/brace-expansion`, `node_modules/@nestjs/cli/node_modules/brace-expansion`, `node_modules/@next/eslint-plugin-next/node_modules/brace-expansion`, `node_modules/@typescript-eslint/typescript-estree/node_modules/brace-expansion`, `node_modules/brace-expansion`, `node_modules/editorconfig/node_modules/brace-expansion`, `node_modules/jest-config/node_modules/brace-expansion`, `node_modules/jest-runtime/node_modules/brace-expansion`, `node_modules/js-beautify/node_modules/brace-expansion`.

## Required behavior

Install a compatible patched dependency or remove the unused vulnerable dependency. Preserve application behavior and use explicit, reviewed upgrades for major version changes.

## Acceptance and verification

The advisory is absent from a fresh npm audit report. Relevant typechecks, lint, unit tests and production builds pass after the dependency change.

## Verification result

This advisory is absent from [the current dependency audit](reports/dependency-current.json) after compatible upgrades, explicit patched pins and framework updates.
