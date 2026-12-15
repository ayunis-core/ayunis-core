---
name: feature-toggles
description: Add, modify, remove, or review feature toggles. Use when gating a feature, changing a toggle default, or changing behavior shared with a feature-gated path.
---

# Feature Toggles

Read `ayunis-core-backend/src/iam/feature-flags/SUMMARY.md` first; it is the authoritative description of resolution, consumers and the super admin endpoints.

## Two kinds of flags

- **Settable** (`SETTABLE_FEATURE_FLAGS`): decided **per org**. Super admins set them under Super admin settings → Feature flags (platform) and in the Features tab of an org's detail page (org), without a restart. Resolution takes the first level that is set: server config (`FEATURE_*_ENABLED` — `true` On, any other non-empty value Off, unset/blank not set) → org setting → platform setting → built-in default. A set env var locks the flag for every org ("Set by server configuration", PUT answers 409).
- **Server-config only** (`featuresConfig`: external subscriptions, release notes, voice): read from env at boot, the same for every org.

New product features that roll out per customer should be settable. Use server-config only for flags that depend on infrastructure or deployment (a provider key, a cloud-only integration).

## Key files

- Enum: `ayunis-core-backend/src/config/feature-flag.ts` — `FeatureFlag` (all flags)
- Settable list: `ayunis-core-backend/src/iam/feature-flags/domain/settable-feature-flag.ts`
- Config: `ayunis-core-backend/src/config/features.config.ts` — `SETTABLE_FEATURE_ENV` (env var + `builtInDefault`), `SERVER_PREREQUISITES`, `settableFeaturesConfig`, `featuresConfig` (server-config-only flags)
- Module: `ayunis-core-backend/src/iam/feature-flags/` — resolution, guards, use cases, super admin controllers, tables `platform_feature_flags` / `org_feature_flags`
- Guards: `application/guards/feature.guard.ts` (`@RequireFeature`), `application/guards/server-feature.guard.ts` (`@RequireServerFeature`)
- Endpoint: `GET /feature-toggles` in `src/app/presenters/http/app.controller.ts` — needs sign-in, answers for the caller's org; DTO `src/app/presenters/http/dtos/feature-toggles-response.dto.ts`
- ESLint guardrail: `settableFlagConfigReads` in `ayunis-core-backend/eslint.config.mjs`
- Frontend: `src/features/feature-toggles/` (`useIsFeatureEnabled('<flag>Enabled')`), route loaders via `getFeatureToggles(queryClient)` from `src/app/routes/_authenticated/-routines-enabled-query.ts`, flag names in `src/shared/locales/{de,en}/super-admin-settings-feature-flags.json`
- Docs: `DEPLOYMENT.md` → "Letting super admins set feature flags", `ayunis-core-backend/.env.example`

## Define both contracts first

Before implementation, state the observable behavior with the flag on and off **for an org**. Identify any existing workflow that shares a route, controller, navigation action, service, or persisted state with the gated feature.

- Gate the narrowest new entry point that satisfies the product contract.
- Keep shared cleanup, revocation, logout, recovery, and existing-user paths available unless the disabled-state contract explicitly removes them.
- Do not switch an existing shared consumer to a gated endpoint without proving its flag-off behavior.
- Decide what happens to an org's data and queued work when its flag goes off and back on (existing flags keep data; queued jobs follow the flag as it is when they run).

## Reading a settable flag

Never read a settable flag from config outside `src/iam/feature-flags` and `src/config` — ESLint fails on it, and `features.<settable flag>` no longer exists. Pick by where the code runs:

- **HTTP route of a signed-in user**: `@RequireFeature(FeatureFlag.X)` on the controller (all routes) or a method. It resolves for `request.user`'s org; off or no signed-in user → 404. The decorator composes `UseGuards` — don't add `@UseGuards(FeatureGuard)`. The controller's module imports `FeatureFlagsModule`.
- **Application code with a known org** (runs, capabilities, use cases, workers): `ResolveFeatureFlagsUseCase` with `new ResolveFeatureFlagsQuery(orgId)`. Without an org it uses the request/job CLS context. Pass the org explicitly in background work (a routine run resolves for the routine's org, a sync job for the location's org).
- **No known org** (public files, manifests, platform-wide settings, starting a worker or sweep): `ServerAllowsFeatureUseCase` / `GetServerAllowedFeaturesUseCase`, or `@RequireServerFeature(flag)` on a route. These only say whether server config switches the flag off; per-org decisions happen per job.

Server-config-only flags: `@RequireFeature` reads them from `featuresConfig`; elsewhere inject `featuresConfig`.

## Adding a new toggle

### Backend — settable flag

1. Add the member to `FeatureFlag` in `src/config/feature-flag.ts` (value `<camelCase>Enabled`).
2. Add it to `SETTABLE_FEATURE_FLAGS`.
3. Add its `SETTABLE_FEATURE_ENV` entry in `features.config.ts`: `FEATURE_<SNAKE_CASE>_ENABLED` and `builtInDefault` (normally `false`). If it cannot work without some infrastructure, add a `SERVER_PREREQUISITES` entry so it is locked off without it.
4. Add it to the three regexes of `settableFlagConfigReads` in `eslint.config.mjs` (`settableFlagPattern`, the `TemplateLiteral` enum names, the `FEATURE_*_ENABLED` env names).
5. Add the property to `FeatureTogglesResponseDto` with `@ApiProperty`. `GetFeatureTogglesUseCase` returns every flag already.
6. Gate consumers as in **Reading a settable flag**.
7. Add the variable empty to `.env.example` and to the settable list in its comment and in `DEPLOYMENT.md` → "Letting super admins set feature flags".
8. Run `pnpm test feature-flag` and the specs of the consumers. In unit specs, stub resolution with `createResolveFeatureFlagsUseCase({ [orgId]: [FeatureFlag.X] })` / `settableFeatureFlagStates` from `src/iam/feature-flags/application/testing/feature-flags.fixtures.ts`.

No migration is needed: settings are rows keyed by the flag string; the super admin endpoints and pages list `SETTABLE_FEATURE_FLAGS`.

### Backend — server-config-only flag

1. Add the member to `FeatureFlag`.
2. Add it to the `featuresConfig` factory in `features.config.ts` (`parseBooleanWithDefault(process.env.FEATURE_<NAME>_ENABLED, <default>)`); `FeaturesConfig` derives from the enum.
3. Add the property to `FeatureTogglesResponseDto`, document the variable in `.env.example`.

### Frontend

1. Regenerate the API client (`fix-schema-drift`); never edit generated code.
2. For a settable flag, add its name under `flags.<flag>` in `src/shared/locales/{de,en}/super-admin-settings-feature-flags.json`.
3. Read it with `useIsFeatureEnabled('<flag>Enabled')` from `@/features/feature-toggles`; it treats loading and unknown as off.
4. Gate the sidebar item in `AppSidebar.tsx` (conditional spread, see `recordingsEnabled`).
5. Gate route loaders: `throw redirect({ to: '/chat' })` when off (see `-recordings-enabled.ts`).
6. Gate any other UI that references the feature (chat widgets, plus button, settings tabs, etc.).

## Changing a default or releasing a feature

For a settable flag, the effective state on a host is the first set level: the host's `ayunis-core-backend/.env`, then org rows, then the platform row, then `builtInDefault`. Check the host's `.env` before claiming an environment flipped.

- **Release to everyone on a host**: a super admin sets the platform setting On (after the env var is removed or left empty and the backend restarted — see `DEPLOYMENT.md`). No code change.
- **Pilot for some orgs**: org setting On, platform left Default.
- **Change `builtInDefault`** only when every host that leaves the var unset and has no platform row should change; it is a product decision.
- Removing an env line that is `true` turns the feature off for every org until the platform setting is On.

Server-config-only flags: edit the default in `featuresConfig`; it applies only where the host's `.env` doesn't set the var.

## Verification

1. **Flag ON** — the normal e2e run. The main CI backend (port 3000) sets the settable flags `true` in the `.env` heredoc of `.github/workflows/e2e-tests.yml`; add the new one there.
2. **Flag OFF** — required when the gate lands on something that already existed (a route, controller, navigation entry, or persisted state an existing workflow depends on). If the gate covers only new code, OFF means "feature absent". One focused spec, never a duplicated suite.
3. **Per-org (settable flags)** — flags are a tenant boundary, so AGENTS.md §9 applies: two fresh orgs, assert both closed, switch the flag on for one org, assert that org open and the other still closed. Cover every affected surface (API, sidebar, routes, chat capabilities, background jobs).

### E2E setup for settable flags

No extra backend per flag is needed. The CI "flags" backend (port 3003, step `Start backend with recordings, memory, connectors, OParl and Excel disabled`) leaves the settable vars empty so the settings decide. Add the new flag there as `FEATURE_<NAME>_ENABLED: ''` — removing it would inherit the main `.env`'s `true` and lock it on. An explicit `'false'` instead proves "server config wins over an org setting".

- Specs reach it via `E2E_RECORDINGS_DISABLED_BASE_URL` / `..._API_URL` (default `http://localhost:3003`); see `tests/feature-flags/org-feature-flags.spec.ts` and `org-chat-feature-flags.spec.ts`.
- Flag-off specs: a fresh org on that backend is off by default (the `*-disabled.spec.ts` specs).
- Org settings: `setOrgFeatureFlag` / `createSuperAdminApiFor(apiUrl)` from `src/clients/api/feature-flags.client.ts` (through the API), or `setOrgFeatureFlag` in `src/clients/database.client.ts` for a flag server config locks. UI path: `chooseFeatureFlagSetting` in `src/flows/feature-flags.flow.ts`.
- Only change fresh orgs. A **platform** setting affects every org on that backend, so those tests go in `tests/feature-flags/platform-feature-flags.spec.ts` — the serial `platform-feature-flags` Playwright project, excluded from `chromium` and run after the suite (step `Test platform feature flags`). Reset what you set.

### E2E setup for server-config-only flags

The flag resolves from `process.env` at boot, so the OFF state needs its own backend: the same build started again with the var off on a spare port, health-polled, its log in the `backend-log` artifact (see `Start backend without release notes`, port 3004, and `tests/notifications/release-notes-disabled.spec.ts`). Reuse an existing extra backend if its config fits.

Locally: start the flag-off backend as described in **Extra processes outside `./dev`** in `dev-environment`, with a `timeout`-wrapped `node dist/src/main` on a spare port. Never use the CI step's `nohup … &`. Shell env wins over `.env.dev` and `.env`, but `ayunis-core-backend/.env.local` overrides the shell — remove the flag from it first. Never hand-edit the generated `.env.dev`.

Mocked guards, mocked resolvers, mocked API clients, and direct controller invocation exercise wiring, not runtime composition: they do not satisfy the OFF contract for a shared path.

Record ON, OFF and per-org results in the PR validation summary.

## Turning a toggle on for local work

- **Settable flag**: leave `FEATURE_<NAME>_ENABLED` unset locally and switch it on as the seeded super admin under Super admin settings → Feature flags (platform) or the org's Features tab. No restart. Setting it in `.env.local` instead locks it for every org and makes the setting UI refuse changes.
- **Server-config-only flag**: follow **Local Backend Environment Overrides** in `dev-environment` and restart.

Don't edit a default in code for a local need. Verify the effective state signed in as a user of the org (`GET /api/feature-toggles` answers for the caller's org), or as super admin via `GET /api/super-admin/feature-flags` / `GET /api/super-admin/orgs/<orgId>/feature-flags`, which also show the deciding `source`.

## Guard behavior

- `@RequireFeature(flag)` on class → all routes of the controller; on method → that route
- Settable flag → resolved for `request.user`'s org; other flags → server config
- Off, or no signed-in user → `NotFoundException` (404)
- `@RequireServerFeature(flag)` → 404 only while server config switches the flag off
- No metadata → guard is a no-op
