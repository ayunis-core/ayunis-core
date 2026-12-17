# API contracts

## Core Connect internal API

`core-connect.openapi.json` is generated from Core's actual internal sync controllers.
Run `pnpm --filter core-backend contracts:openapi` to regenerate. Do not edit it.
The exporter needs no database, Fynn credentials or running backend.

`@ayunis-core/connect-sdk` generates its HTTP client from this file with Orval, and
Ayunis Connect consumes the published package. Update the file and the SDK together
when changing a route, parameter, status or response.
The runtime public Swagger document continues to exclude these controllers.

Tests cover internal operation IDs, UUID paths, optional delivery headers, typed
responses, bearer security and absence from public paths and models. Existing
controller HTTP tests cover authentication, flag gating and provider failures.
CI regenerates the file and fails on drift.
