# Nodemailer: A ";" inside a quoted string or comment ends an address group early in addressparser, turning display text into a recipient

Status: Resolved — advisory absent from current audit
Priority: P2

## Problem and evidence

The npm audit baseline on 2026-11-04 reports moderate severity for nodemailer, with vulnerable ranges >=3.0.0 <10.1.4. Advisory: [GHSA-m943-m63m-w62w](https://github.com/advisories/GHSA-m943-m63m-w62w).

Affected installed paths: `node_modules/nodemailer`.

## Required behavior

Install a compatible patched dependency or remove the unused vulnerable dependency. Preserve application behavior and use explicit, reviewed upgrades for major version changes.

## Acceptance and verification

The advisory is absent from a fresh npm audit report. Relevant typechecks, lint, unit tests and production builds pass after the dependency change.

## Verification result

This advisory is absent from [the current dependency audit](reports/dependency-current.json) after compatible upgrades, explicit patched pins and framework updates.
