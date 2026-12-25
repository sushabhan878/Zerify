---
name: verify
description: Run the same checks as CI before handing off or opening a pull request.
---
Run from the repository root, stop at the first failure and report its output:

1. `npm exec --workspace=@zerify/backend -- prisma validate`
2. `npm run lint`
3. `npm test`
4. `npm run build`

Then check `git status` for files the build changed that should not be committed.
