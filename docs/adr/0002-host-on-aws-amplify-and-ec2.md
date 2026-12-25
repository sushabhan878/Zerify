# Host the web apps on AWS Amplify and the API on EC2

- **Status:** Accepted
- **Date:** 2026-12-24
- **Authors:** AI Agent

## Context & Problem Statement

Zerify should run on AWS at the lowest cost. Amplify Hosting functions stop after 60 seconds, while the API keeps Socket.IO connections open and runs interval jobs, so Amplify cannot host all of it.

## Decision Drivers

- Lowest cost, HTTPS and secure WebSockets without needing a domain
- No API port or SSH open to the internet

## Considered Options

- Amplify for the web apps, one EC2 instance behind CloudFront for the API
- Everything on one EC2 instance
- Amplify for the web apps, API left on Render

## Decision Outcome

Chosen option: Amplify plus EC2, because it keeps the whole application on AWS and leaves the API unchanged.

AWS becomes the public site and runs `main`. Vercel and Render become the test site and run `dev`, with their own database and Cashfree test keys. The public domains move only after AWS passes a full test on temporary addresses.

### Positive Consequences

- Amplify's Basic plan is free.
- CloudFront reaches the API through a VPC origin; settings are encrypted in SSM Parameter Store.

### Negative Consequences

- The Basic plan pauses the web apps at its limits, so usage needs watching once the site is public.
- One instance: a deploy or failure briefly interrupts the API.
- EC2, its disk and its public IPv4 address use Free Tier credits, then are billed.
- Database migrations remain a separate, approved step.
- Per-visitor auth rate limits rely on `cloudfront-viewer-address`, which Amplify sets at ingress and clients could not forge when tested. Recheck this if the host changes.
