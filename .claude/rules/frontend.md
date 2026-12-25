---
paths: ["apps/frontend/**", "apps/landing-page/**", "apps/admin/**", "packages/ui/**"]
---
# Frontend

- Keep components small (about 200 lines at most); split large pages and modals into feature subfolders.
- API calls go through `src/services`, not `fetch` inside components.
- Use Tailwind tokens, not arbitrary hex values.
- Every async action has loading, error and empty states; interactive elements have accessible labels.
- Never put secrets in `NEXT_PUBLIC_*` variables.
