---
name: new-endpoint
description: Checklist for adding or changing a backend API route.
---
1. DTO with `class-validator` decorators for every accepted property.
2. Route with `JwtAuthGuard` and an ownership or role guard.
3. Logic in the service; database access in the repository or a transaction.
4. Swagger decorators.
5. Tests for success, unauthorised access and invalid input.
6. Matching client function in `apps/frontend/src/services`.
7. Update `docs/API.md`.
