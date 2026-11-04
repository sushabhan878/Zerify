# @nestjs/core Improperly Neutralizes Special Elements in Output Used by a Downstream Component ('Injection')

Status: Resolved — advisory absent from current audit
Priority: P2

## Problem and evidence

The npm audit baseline on 2026-11-04 reports moderate severity for @nestjs/core, with vulnerable ranges <=11.1.17. Advisory: [GHSA-36xv-jgw5-4q75](https://github.com/advisories/GHSA-36xv-jgw5-4q75).

Affected installed paths: `node_modules/@nestjs/core`.

## Required behavior

Install a compatible patched dependency or remove the unused vulnerable dependency. Preserve application behavior and use explicit, reviewed upgrades for major version changes.

## Acceptance and verification

The advisory is absent from a fresh npm audit report. Relevant typechecks, lint, unit tests and production builds pass after the dependency change.

## Verification result

This advisory is absent from [the current dependency audit](reports/dependency-current.json) after compatible upgrades, explicit patched pins and framework updates.
