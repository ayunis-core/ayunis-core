---
name: fix-schema-drift
description: Fix OpenAPI schema drift between backend and frontend. Use when CI fails with "API Schema Drift" or "API client is out of date", or after adding/changing backend controllers or DTOs.
---

# Fix OpenAPI Schema Drift

## Prerequisites

The dev stack of **this checkout** must be running (`./dev status`). Start with `./dev up --slot N` if needed.

## Fix

Fetch the schema from this checkout's backend. Its port depends on the dev slot (`3000 + slot × 10`), and without `VITE_API_BASE_URL` the fetch falls back to the frontend `.env` value (`http://localhost:3000/api`, slot 0) — which may be another checkout's or another developer's backend serving a different schema.

```bash
SLOT=$(cat .dev/slot)
cd ayunis-core-frontend
VITE_API_BASE_URL="http://localhost:$((3000 + SLOT * 10))/api" pnpm run openapi:update
cd ..
pnpm --filter ayunis-core-e2e run openapi:generate
```

Then stage and commit the changed files per `git-workflow`: amend the branch that changed the backend, or commit them as their own change.

## Notes

- Never hand-edit generated files — always regenerate via `pnpm run openapi:update`
- The frontend command fetches from `VITE_API_BASE_URL` (an exported value wins over the frontend `.env`) and formats the shared schema and generates both the Web-owned and temporary legacy clients. The format step keeps the schema in Prettier's compact-when-fits style.
- Check the schema diff before committing: endpoints or DTOs this branch didn't touch appearing or disappearing means the schema came from the wrong backend.
- If you ever need to format the schema by itself: `pnpm run openapi:format`
- Formatting-only changes are normal — still commit them to keep CI green
