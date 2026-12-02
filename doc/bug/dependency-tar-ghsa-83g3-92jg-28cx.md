# Arbitrary File Read/Write via Hardlink Target Escape Through Symlink Chain in node-tar Extraction

Status: Resolved — advisory absent from current audit
Priority: P1

## Problem and evidence

The npm audit baseline on 2026-11-04 reports high severity for tar, with vulnerable ranges <7.5.8. Advisory: [GHSA-83g3-92jg-28cx](https://github.com/advisories/GHSA-83g3-92jg-28cx).

Affected installed paths: `node_modules/tar`.

## Required behavior

Install a compatible patched dependency or remove the unused vulnerable dependency. Preserve application behavior and use explicit, reviewed upgrades for major version changes.

## Acceptance and verification

The advisory is absent from a fresh npm audit report. Relevant typechecks, lint, unit tests and production builds pass after the dependency change.

## Verification result

This advisory is absent from [the current dependency audit](reports/dependency-current.json) after compatible upgrades, explicit patched pins and framework updates.
