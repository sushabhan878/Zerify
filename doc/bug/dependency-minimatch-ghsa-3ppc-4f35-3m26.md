# minimatch has a ReDoS via repeated wildcards with non-matching literal in pattern

Status: Resolved — advisory absent from current audit
Priority: P1

## Problem and evidence

The npm audit baseline on 2026-11-04 reports high severity for minimatch, with vulnerable ranges >=9.0.0 <9.0.6. Advisory: [GHSA-3ppc-4f35-3m26](https://github.com/advisories/GHSA-3ppc-4f35-3m26).

Affected installed paths: `node_modules/@jest/reporters/node_modules/minimatch`, `node_modules/@nestjs/cli/node_modules/minimatch`, `node_modules/@next/eslint-plugin-next/node_modules/minimatch`, `node_modules/@typescript-eslint/typescript-estree/node_modules/minimatch`, `node_modules/editorconfig/node_modules/minimatch`, `node_modules/jest-config/node_modules/minimatch`, `node_modules/jest-runtime/node_modules/minimatch`, `node_modules/js-beautify/node_modules/minimatch`, `node_modules/minimatch`.

## Required behavior

Install a compatible patched dependency or remove the unused vulnerable dependency. Preserve application behavior and use explicit, reviewed upgrades for major version changes.

## Acceptance and verification

The advisory is absent from a fresh npm audit report. Relevant typechecks, lint, unit tests and production builds pass after the dependency change.

## Verification result

This advisory is absent from [the current dependency audit](reports/dependency-current.json) after compatible upgrades, explicit patched pins and framework updates.
