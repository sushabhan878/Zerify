# glob CLI: Command injection via -c/--cmd executes matches with shell:true

Status: Resolved — advisory absent from current audit
Priority: P1

## Problem and evidence

The npm audit baseline on 2026-11-04 reports high severity for glob, with vulnerable ranges >=10.2.0 <10.5.0. Advisory: [GHSA-5j98-mcp5-4vw2](https://github.com/advisories/GHSA-5j98-mcp5-4vw2).

Affected installed paths: `node_modules/@jest/reporters/node_modules/glob`, `node_modules/@nestjs/cli/node_modules/glob`, `node_modules/@next/eslint-plugin-next/node_modules/glob`, `node_modules/glob`, `node_modules/jest-config/node_modules/glob`, `node_modules/jest-runtime/node_modules/glob`, `node_modules/js-beautify/node_modules/glob`.

## Required behavior

Install a compatible patched dependency or remove the unused vulnerable dependency. Preserve application behavior and use explicit, reviewed upgrades for major version changes.

## Acceptance and verification

The advisory is absent from a fresh npm audit report. Relevant typechecks, lint, unit tests and production builds pass after the dependency change.

## Verification result

This advisory is absent from [the current dependency audit](reports/dependency-current.json) after compatible upgrades, explicit patched pins and framework updates.
