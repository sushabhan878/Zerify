# minimatch has potential denial of service via globparts amplification

Status: Open — upstream development dependency
Priority: P2

## Problem and evidence

The npm audit baseline on 2026-11-04 reports moderate severity for minimatch, with vulnerable ranges <11.0.1. Advisory: [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249).

Affected installed paths: `node_modules/@jest/reporters/node_modules/minimatch`, `node_modules/@nestjs/cli/node_modules/minimatch`, `node_modules/@next/eslint-plugin-next/node_modules/minimatch`, `node_modules/@typescript-eslint/typescript-estree/node_modules/minimatch`, `node_modules/editorconfig/node_modules/minimatch`, `node_modules/jest-config/node_modules/minimatch`, `node_modules/jest-runtime/node_modules/minimatch`, `node_modules/js-beautify/node_modules/minimatch`, `node_modules/minimatch`.

## Required behavior

Install a compatible patched dependency or remove the unused vulnerable dependency. Preserve application behavior and use explicit, reviewed upgrades for major version changes.

## Acceptance and verification

The advisory is absent from a fresh npm audit report. Relevant typechecks, lint, unit tests and production builds pass after the dependency change.

## Verification result

This advisory remains in development tooling. The production-only audit reports zero vulnerabilities. A compatible upstream fix is needed; forcing a major API change into legacy consumers would break lint/test tooling. See [audit results](README.md#remaining-upstream-issues).
