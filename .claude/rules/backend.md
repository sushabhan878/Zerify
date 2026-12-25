---
paths: ["apps/backend/**/*.ts"]
---
# Backend

- Layering: controller (HTTP only) → service (business rules) → repository or `PrismaService`.
- Inject through the constructor with `private readonly`.
- Throw Nest HTTP exceptions; never return raw errors or stack traces.
- Put `@UseGuards(JwtAuthGuard, …)` on every non-public route. Public routes (webhooks, OAuth callbacks) must verify a signature or signed state.
- Log with the Nest `Logger`. Never log tokens, OTPs, card numbers or account numbers.
- External calls need a timeout and a defined behaviour for ambiguous results.
