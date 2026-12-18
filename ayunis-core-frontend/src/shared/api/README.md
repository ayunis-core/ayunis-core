# Frontend API integration

The full API schema lives in the repo-root `openapi/core.openapi.json`; the Web frontend owns the generated requests, React Query hooks and DTOs in `generated/`. Import endpoints and schemas through `@/shared/api/endpoints` and `@/shared/api/schemas`.

This directory also owns cookie transport setup, deploy-gap retries, uploads, request diagnostics, error parsing and common query parameters.

Run `pnpm run openapi:update` here against the backend to fetch the Web specification and regenerate the client and endpoint templates. Embedded apps own a separate, restricted specification and generated client.
