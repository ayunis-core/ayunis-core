---
name: ayunis-core-backend
description: Ayunis Core backend specifics — module boundaries, key files, and project conventions. Complements the nestjs-hexagonal-backend skill.
---

# Ayunis Core Backend

Load the `nestjs-hexagonal-backend` skill first — this skill adds project-specific context on top.

## Working Directory

**All commands run from `ayunis-core-backend/`:**

```bash
cd ayunis-core-backend
```

## Module Boundaries

The backend enforces strict bounded contexts:

- **`src/domain/*`** — Core business logic (agents, threads, messages, runs, models, tools, prompts, sources, RAG, etc.)
- **`src/iam/*`** — Identity and access management (auth, users, orgs, subscriptions, quotas, teams, etc.)
- **`src/common/*`** — Shared infrastructure only (base classes, utilities)
- **`src/admin/*`** — Super admin routes

Cross-module communication uses **exported use cases**, not ports/adapters. When module A needs functionality from module B, module A imports B's module and injects B's use case directly — do NOT create a port in A with an adapter that wraps B. Ports (abstract interfaces) are only for **infrastructure boundaries within a module** (e.g., a repository port implemented by a persistence adapter).

From another module, import only its use cases (with their commands, queries and results), `domain/**`, error files at the root of `application/`, `application/events|models|guards|decorators/**`, records, persistence mappers, presenter DTOs and mappers, and anything in `src/domain/ownership/`. Never import another module's services, ports, util, registries or other infrastructure. A module's root Nest module exports only its own use cases and guards, root modules (its own or another module's), third-party Nest modules and providers from `src/common`; don't add other exports.

Layers: `domain/` imports no other layer; `application/` imports no `infrastructure/` or `presenters/`; ports import no use cases or services; presenters call use cases only (no infrastructure, ports or services); infrastructure imports no presenters or services, and only its inbound adapters (queue consumers in `queue/`, scheduled tasks in `tasks/`, passport strategies in `adapters/strategies/`) call use cases; `src/common` imports nothing from `src/domain` or `src/iam`. New files use the fixed folder names and file suffixes listed under "Backend architecture rules" in [ARCHITECTURE.md](../../ARCHITECTURE.md) (e.g. `application/use-cases/<name>/<name>.use-case.ts`, `application/models/*.model.ts`).

`pnpm run deps:check` enforces all of this in pre-commit and CI: dependency-cruiser checks the imports, `scripts/check-architecture.ts` checks root-module exports, folder names, file suffixes and assignments to domain fields. A violation fails unless it is in a baseline of known violations (`.dependency-cruiser-known-violations.json`, `.architecture-known-violations.json`). Only the `entity-state` list has entries: assignments that existed before the rule. Never add an entry to get a change through; when you fix one, remove it with `pnpm run deps:baseline`.

**The injection point must be module A's application layer (a use case or service) — never an infrastructure adapter. Infrastructure must not import use cases** (enforced by the `adapters-no-use-cases` dependency-cruiser rule; inbound/driving adapters — queue consumers, scheduled tasks and passport strategies — are exempt). If an adapter seems to need another module's functionality because the relevant data only appears mid-fetch, restructure so the adapter returns raw data and the application layer makes the cross-module call (e.g. the Cheerio URL adapter returns raw bytes, and `RetrieveUrlUseCase` decides whether to delegate PDFs to the file-retrieval use case).

**Persistence records are an exception to the cross-module rule.** TypeORM schema records (`*.record.ts`) may reference records from other modules via `@ManyToOne` / `@OneToOne` + `@JoinColumn` to declare foreign-key relationships — this is required for referential integrity (see the `typeorm-migrations` skill). The "don't cross modules" guidance applies to application-layer code (use cases, services), not to schema records, which are infrastructure that must mirror the DB.

Before modifying any module, read its `SUMMARY.md`. See [ARCHITECTURE.md](../../ARCHITECTURE.md) for the complete module index.

## Place Responsibilities Before Writing Code

Before adding a backend file, inventory the target module's existing directories and inspect the two closest analogues. Follow the module's established vocabulary and placement; do not create a file directly under a layer root such as `application/` when its role belongs in an existing subdirectory.

Assign each responsibility to one layer before implementation:

- **Presenter DTOs** validate transport input completely, including conditional requirements and exact confirmation values.
- **Controllers** translate validated HTTP input, invoke use cases, and translate results. They do not repeat DTO validation, make business decisions, or query repositories.
- **Application models** hold data and behavior shared across commands or use cases without becoming domain state. Put them under `application/models/`.
- **Domain** makes every business decision. A rule about one entity is a method on it (`subscription.cancel(now)`). A rule across entities is a pure function in `domain/`: data in, decision out, no I/O. Facts from other modules come in as plain values (a user count, not `User[]`).
- **Use cases** run one operation: check access, load, call the domain, save, emit events.
- **Application services** hold steps shared by several use cases that need I/O, access checks, or technical state such as caches and locks. They contain no business rules.
- **`util/`** holds technical helpers only, never business rules.
- **Infrastructure records and mappers** mirror persistence; they do not decide application policy.

Details for business rules:

- `application/` never assigns fields of domain classes; it calls a method that applies the rule (`deps:check` enforces this).
- Reuse alone is no reason for a service. A shared rule goes into the domain; only shared steps with I/O go into a service.
- Domain functions are plain exports in a file named after the rule. Use static methods only to create an instance of their class.
- Errors the domain throws live in `domain/`, because it can't import from `application/`.
- State that concurrent requests change, such as lockout counters, stays an atomic database update in the repository. Don't turn it into load, change, save.
- Quick test: logic you can test without mocks belongs in the domain.

Older modules still keep rules in use cases, services and `util/`. Don't copy that placement. When you change such a rule, move that rule into the domain; leave the rest of the module alone.

Before finalizing the design, check for the same rule or entity lookup in adjacent controllers and use cases. Consolidate duplicated decisions in the domain and avoid loading the same entity twice in one request path.

## ConfigService access — match the `registerAs` namespace

Backend config is loaded via `registerAs('<namespace>', () => ({...}))` factories. **The lookup key must be prefixed with the namespace**, or `ConfigService.get(...)` returns `undefined` and the call site silently uses a missing value (e.g. `apiKey: undefined` → 401 at runtime, not at boot).

For model providers, the namespace is `models`:

```typescript
// CORRECT ✓
this.configService.get<string>('models.mistral.apiKey')
this.configService.get<string>('models.openai.apiKey')
this.configService.get<string>('models.anthropic.apiKey')

// WRONG ✗ — un-namespaced; returns undefined
this.configService.get<string>('mistral.apiKey')
```

Before adding a new provider handler, **grep an existing one** for the exact key path rather than transcribing from the `.env` variable name — the env-var → config-key mapping lives in the `registerAs` factory and the namespace is easy to drop on the floor.

## User Context

User identity comes from `ContextService`, not method parameters:

```typescript
// CORRECT ✓
const userId = this.contextService.get('userId');

// WRONG ✗
async execute(command: { userId: string })  // Don't pass context
```

## Outbound Provider Errors

Any code path that calls an external provider over the network (LLM inference, embeddings, Mistral OCR, vendor SDKs) must classify failures through the shared taxonomy in `src/common/errors` (AYC-538) — do **not** invent per-adapter "service busy / timeout" error classes:

```typescript
const providerError = wrapProviderFailure(error, { provider, modelId });
if (providerError) throw providerError; // ProviderUnavailableError family
// else: ApplicationError rethrows as-is; upstream 4xx and unknown errors
// stay in the module's own error family (potentially OUR bug — must remain
// a distinct, first-occurrence-alerting AppSignal incident)
```

- `wrapProviderFailure` returns `ProviderConnectionError` (502) / `ProviderTimeoutError` (504) / `ProviderServerError` (502) for transport failures (errno, undici, TLS codes, SDK wrapper names — cause chains are walked) and upstream 5xx; `undefined` for everything else.
- **Grouping contract**: each error sets `name === code === PROVIDER_UNAVAILABLE_<CLASS>_<PROVIDER>` so AppSignal opens one incident per provider+failure-class. There is only one reporting path — `setError()` *is* `span.recordException()`, and AppSignal's SpanProcessor forwards every `exception` span event from every span — and OpenTelemetry derives the grouping key `exception.type` as **`code ?? name`** (truthy `code` wins). Setting both to the same string is what makes the key stable no matter which span records it. Never add these errors to `ignoreErrors` in `appsignal.cjs` — per-occurrence notifications are disabled AppSignal-side so rate-based anomaly triggers keep working.
- **Suppressions are a registry, not a config literal**: every `ignoreErrors` / `ignoreRequestHook` / disabled-instrumentation entry lives in `SUPPRESSIONS` in `appsignal-hooks.cjs` (AYC-563) and must carry a `reason` and an owning `ticket`. The spec asserts each `ignoreErrors` entry against a real instance of its error, because an entry naming a class whose instances carry a `.code` suppresses nothing at all — silently. `appsignal.cjs` only consumes the registry; it decides nothing.
- Reference choke points: `stream-inference.use-case.ts`, `get-inference.use-case.ts` (models), `embed-text.use-case.ts` (embeddings), `mistral-file-retriever.handler.ts` (OCR, incl. `ProviderRequestRejectedError` for machine-generated 4xx — but not 401/403 auth-config bugs).
- **Not a provider**: fetching customer-pasted URLs. Keep `UrlRetrieverRetrievalError` (422) and enrich its metadata with `classifyTransportError()` output instead.
- This hand-written translate-catch at outbound choke points is the sanctioned exception to `use-case-reference`'s "no hand-written try/catch error boundaries" rule.

## Key Files

| Purpose                     | Location                                        |
| --------------------------- | ----------------------------------------------- |
| Architecture & module index | `ARCHITECTURE.md`                               |
| Module summaries            | `src/[area]/[module]/SUMMARY.md`                |
| TypeORM config              | `src/db/datasource.ts`                          |
| OpenAPI spec                | `http://localhost:PORT/api/docs` (when running) |

> [!IMPORTANT] Always update `ARCHITECTURE.md` and the module's `SUMMARY.md` file if necessary!

## Testing

Load the `backend-testing` skill before writing, changing, or deleting a spec,
or deciding how to verify a change. It also covers how to run Jest (always
`pnpm test`, never bare `jest`).

## Runtime Health Check

When runtime validation is required by the repository's Proportional Workflow, verify the service responds before exercising the changed behavior:

```bash
curl http://localhost:PORT/api/health
```

The port depends on the dev slot — check with `./dev status` from the repo root.
