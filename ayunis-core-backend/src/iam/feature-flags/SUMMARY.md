# Feature Flags

Decides per org whether a settable feature is on, and gates the API on it.

## Settable flags

`SETTABLE_FEATURE_FLAGS` (`domain/settable-feature-flag.ts`): Recordings,
Memory, Connectors, OParl, ExcelAddin, ReadAloud, SlideDecks and
RemoteEnvironments. Voice, external
subscriptions and release notes are not settable and stay plain server config
in `src/config/features.config.ts`. The `FeatureFlag` enum lives in
`src/config/feature-flag.ts` so this module and the config can both import it
without a cycle.

## Levels and resolution

Each settable flag has three levels, each On, Off or not set:

1. **Server config**: the flag's `FEATURE_*_ENABLED` env variable, read by
   `settableFeaturesConfig` (`settableFeatures` namespace): `true` is On, any
   other non-empty value is Off, unset or blank is not set. Read aloud is Off
   at this level while voice isn't configured (no `MISTRAL_API_KEY`), and
   Connectors while `CONNECTOR_ENCRYPTION_KEY` isn't set, since connections
   couldn't store their credentials.
2. **Org setting**: a row in `org_feature_flags` (`orgId`, `flag`,
   `enabled`, primary key `(orgId, flag)`, FK to `orgs` `ON DELETE CASCADE`).
3. **Platform setting**: a row in `platform_feature_flags` (`flag` primary
   key, `enabled`).

"Not set" is the absence of a row. The pure `resolveFeatureFlag`
(`domain/feature-flag-resolution.ts`) takes the first level that is set, in
the order server config → org → platform, else the flag's built-in default
(off for every current flag), and reports `{ enabled, source }` with source
`server`, `org`, `platform` or `default`. The org comes before the platform so
an org can be an exception to the platform setting; only server config
overrides every org. Rows of a flag that is no longer settable are ignored.

The migration only creates the tables, so with no rows every flag behaves as
before: server config, else the built-in default. Deleting an org removes its
rows through the cascade (orgs deletion cascade contract).

## Use cases (exported)

- `ResolveFeatureFlagsUseCase(query)` → `ResolvedFeatureFlags` for every
  settable flag of `query.orgId`, by default the org of the request or job
  context (`getRequiredOrgId`). Background work without a request runs it
  inside `OrgContextRunner` or passes the org explicitly.
- `ServerAllowsFeatureUseCase(flag)` → true unless server config switches the
  flag Off. For places that serve no known org (the Excel add-in's files and
  manifest, the recording fair-use limit).
  `GetServerAllowedFeaturesUseCase()` answers it for every settable flag.
- `GetFeatureTogglesUseCase(query)` → every `FeatureFlag` for `query.orgId`,
  by default the caller's org: settable flags resolved, the others from
  server config. Backs `GET /feature-toggles`.

- `GetPlatformFeatureFlagsUseCase()` → per settable flag its server config,
  platform setting (`null` when not set) and the state every org without its
  own setting gets, with its source (`server`, `platform` or `default`).
- `SetPlatformFeatureFlagUseCase(command)` saves On or Off, or removes the
  platform setting for `enabled: null` (Default).
- `GetOrgFeatureFlagsUseCase(query)` → per settable flag its server config,
  platform setting, the org's setting (each `null` when not set) and the
  state the org gets, with its source. `FeatureFlagOrgNotFoundError` (404,
  `ORG_NOT_FOUND`) for an unknown org.
- `SetOrgFeatureFlagUseCase(command)` saves On or Off for one org, or removes
  the org setting for `enabled: null` (Inherit), so the org follows the
  platform setting again. 404 for an unknown org.

Both setters refuse with `FeatureFlagSetByServerConfigError` (409) while
server config sets the flag, since the setting would have no effect
(`ServerConfigLockService`). The repository reads `orgs` through `OrgRecord`
instead of importing `OrgsModule`, which depends on this module through
`CreditRatesModule` and `PlatformConfigModule`: `setOrg` inserts only when the
org exists (`INSERT … SELECT` from `orgs`, upsert on the primary key), and a
removal checks the org only when there was no row.

`RequestScopedFeatureFlagSettingsService` loads an org's settings with one
`UNION ALL` query over both tables (`PostgresFeatureFlagSettingsRepository`)
and keeps the promise in a `WeakMap` keyed by the active CLS store, so the
guard and the handler of one request share it. Nothing is cached between
requests: a saved setting applies on the next request on every instance.
Outside a CLS context every call queries; a failed load is not kept.

## Guard

`@RequireFeature(FeatureFlag.X)` (`application/guards/feature.guard.ts`) sets
metadata and composes `UseGuards(FeatureGuard)`; it is attached per
controller or route, so the global guard order in `IamModule` is unchanged.
`FeatureGuard` runs before `UserContextInterceptor` fills the CLS context, so
it takes the org from `request.user`. A settable flag is resolved for that
org, any other flag is read from server config. Off, or no signed-in user,
answers 404. Each module with a gated controller imports
`FeatureFlagsModule`, whose exports the guard is built from.
`@RequireServerFeature(flag)` is its counterpart for routes that serve no
particular org (see Consumers).

## Consumers

Chat and onboarding resolve per org through `ResolveFeatureFlagsUseCase`:
the runs module's `RecordingsCapability`, `OparlCapability`,
`OnboardingCapability` (Memory), `FeatureGuideCapability` (a guide's
settable `flag`) and `PersonalContextAccessService` (Memory) pass the run's
org, so a routine run in a worker resolves for the routine's org; onboarding's
`GetOnboardingStageUseCase` resolves for the user's org and recordings'
`FindCitedRecordingUseCase` for the org of the request.

Background work: the knowledge-base-sync module's `EnabledSyncProviders`
resolves Connectors for the caller's org on its routes and for the location's
org in its runs and file jobs; its sweep takes connector locations unless
`ServerAllowsFeatureUseCase` says server config switches Connectors off. The
recording summary worker starts unless server config switches Recordings off
and runs queued jobs whatever the org's setting is by then.

Excel add-in sign-in follows the user's org: `SurfaceScopeGuard`,
`MeResponseDtoMapper` and `HandOffSessionUseCase` pass
`GetFeatureTogglesUseCase` for the user's org (`GetFeatureTogglesQuery`) to
the surface registry's pure helpers.

Places that serve no known org follow server config only:
`GetServerAllowedFeaturesUseCase` (`ServerAllowsFeatureUseCase` for every
settable flag) feeds `serveSurfaces`, the add-in manifest and the early 404
of the session handoff; `@RequireServerFeature(flag)`
(`application/guards/server-feature.guard.ts`) answers 404 only while server
config switches the flag off, and gates the super admin's recording fair-use
limit, which applies to the whole platform.

## Super admin endpoints

`SuperAdminFeatureFlagsController` (`super-admin/feature-flags`,
`SUPER_ADMIN` only, 403 for anyone else): `GET` lists every settable flag
(`PlatformFeatureFlagResponseDto`: `serverSetting`, `platformSetting`,
`enabled`, `source`); `PUT :flag` with `{ enabled: boolean | null }` sets the
platform setting, `null` meaning Default. `SuperAdminOrgFeatureFlagsController`
(`super-admin/orgs/:orgId/feature-flags`, same role) does the same for one
org: `GET` (`OrgFeatureFlagResponseDto`, which adds `orgSetting`) and
`PUT :flag`, `null` meaning Inherit. An unknown or non-settable flag answers
400, a flag that server config sets 409, an unknown org 404 and an org ID that
is no UUID 400. The frontend shows them on Super admin settings → Feature
flags and in the Features tab of the org detail page.

## Guardrail

The backend ESLint config (`settableFlagConfigReads` in `eslint.config.ts`)
fails on reading a settable flag from config outside this module, `src/config`
and specs: `features.<flag>` or `settableFeatures` keys,
`settableFeaturesConfig`, and the flags' `FEATURE_*_ENABLED` variables. The
`features` namespace (`featuresConfig`) holds only the flags that are not
settable, so a missed string key would otherwise silently read as off.
