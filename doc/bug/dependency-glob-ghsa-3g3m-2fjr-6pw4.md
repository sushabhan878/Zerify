# Glob: AbortSignal cancellation bypass allows post-timeout filesystem traversal

Status: Resolved — advisory absent from current audit
Priority: P2

## Problem and evidence

The npm audit baseline on 2026-11-04 reports moderate severity for glob, with vulnerable ranges >=9.0.0 <=14.0.1. Advisory: [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4).

Affected installed paths: `node_modules/@jest/reporters/node_modules/glob`, `node_modules/@nestjs/cli/node_modules/glob`, `node_modules/@next/eslint-plugin-next/node_modules/glob`, `node_modules/glob`, `node_modules/jest-config/node_modules/glob`, `node_modules/jest-runtime/node_modules/glob`, `node_modules/js-beautify/node_modules/glob`.

## Required behavior

Install a compatible patched dependency or remove the unused vulnerable dependency. Preserve application behavior and use explicit, reviewed upgrades for major version changes.

## Acceptance and verification

The advisory is absent from a fresh npm audit report. Relevant typechecks, lint, unit tests and production builds pass after the dependency change.

## Verification result

This advisory is absent from [the current dependency audit](reports/dependency-current.json) after compatible upgrades, explicit patched pins and framework updates.
