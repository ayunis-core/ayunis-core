# Architecture

**2-word:** AI Gateway

**8-word:** Multi-tenant AI gateway with skills, tools, and RAG.

**32-word:** Ayunis Core is an open-source AI gateway enabling municipalities to run customizable AI assistants with multi-provider LLM support, tool integration, document retrieval (RAG), and organization-scoped access control. Hexagonal architecture separates domain logic from infrastructure.

---

## Repository Structure

```text
ayunis-core/
├── ayunis-core-backend/       # NestJS API server
├── ayunis-core-frontend/      # React SPA (Feature-Sliced Design)
├── apps/outlook/              # Standalone Outlook add-in
├── apps/environment-runner/   # Remote environment runner (Docker image hosts install)
├── ayunis-core-code-execution/# Sandboxed code execution microservice
├── ayunis-core-anonymize/     # PII anonymization service
├── packages/inference/        # Provider-agnostic inference contracts
├── packages/agent-runtime/    # Bare agent loop and hook contracts
├── packages/agent-extensions/ # Composable capabilities and resource lifetime
├── packages/environment-protocol/ # Core ↔ environment runner contract and MCP transports
├── packages/workspace-tools/  # read, write, edit and bash for a working directory
├── packages/ui/               # Shared React design-system primitives
├── packages/visual-answers/   # Syntax and model reference of the visuals in chat answers
├── ARCHITECTURE.md            # This file
├── AGENTS.md                  # AI coding agent guidelines
└── docker-compose.yml         # Local dev infrastructure
```

---

## Agent package layering

The reusable agent packages form a one-way stack:

```text
@ayunis/inference
        ↑
@ayunis/agent-runtime
        ↑
@ayunis/agent-extensions
        ↑
future @ayunis/agent-harness
```

- [`@ayunis/inference`](packages/inference) defines provider-agnostic messages,
  model requests, and streaming contracts, including how a provider counts a
  request (`TokenEstimator`), plus provider error normalization and the
  shared tiktoken-based estimate.
- [`@ayunis/agent-runtime`](packages/agent-runtime/README.md) is the bare agent
  loop. Hooks are its only extension mechanism; the package has no resource
  initialization or opinionated agent assembly.
- [`@ayunis/agent-extensions`](packages/agent-extensions/README.md) resolves
  named, composable manifests of tools, instructions, and hooks and owns their
  optional cross-run resource lifetime. Static manifests merge into `RunInput`
  before the runtime starts, while extension hooks remain ordinary runtime
  hooks.
- A future `@ayunis/agent-harness` may provide opinionated assemblies and
  defaults on top of the lower layers and accept additional runtime extensions.

[`@ayunis/workspace-tools`](packages/workspace-tools/README.md) stands outside
this stack: plain `read`, `write`, `edit` and `bash` tool definitions over
injected filesystem and command operations, for the environment runner and
for hosts that wrap them as runtime tools.

Runtime extensions are not **Agent Plugins**. Agent Plugins v1 is a portable
filesystem package standard centered on `plugin.json`, Agent Skills, and
`mcp.json`. A future loader may adapt that format into runtime extensions, but
none of these packages implements the Agent Plugins standard.

---

## Backend (NestJS + Hexagonal Architecture)

📁 **[`ayunis-core-backend/src/`](ayunis-core-backend/src/)**

### Surface registry

The backend [surface registry](ayunis-core-backend/src/config/surface-registry.ts)
records each surface's sign-in method, ordered run capabilities, client tools,
feature flag, static prefix, framing policy, and manifest paths. The web uses
cookie sessions and Outlook uses token sessions. The website entry reserves its
configuration for the future visitor API and embed app. A chat capability is
available to a surface when its entry grants it.

### Domain Modules — Core Business Logic

| Module                                                                               | Summary        | Detail                                                                                                        |
| ------------------------------------------------------------------------------------ | -------------- | ------------------------------------------------------------------------------------------------------------- |
| [threads](ayunis-core-backend/src/domain/threads/SUMMARY.md)                         | Conversations  | Chat session management with organization sharing                                                             |
| [messages](ayunis-core-backend/src/domain/messages/SUMMARY.md)                       | Chat History   | Message storage and retrieval                                                                                 |
| [runs](ayunis-core-backend/src/domain/runs/SUMMARY.md)                               | AI Execution   | LLM request tracking, streaming, and chat image upload validation                                             |
| [models](ayunis-core-backend/src/domain/models/SUMMARY.md)                           | LLM Config     | Multi-provider model management                                                                               |
| [tools](ayunis-core-backend/src/domain/tools/SUMMARY.md)                             | Capabilities   | Extensible tool system with JSON schema, CSV/text downloads and the Outlook pane's `outlook__` tools          |
| [skills](ayunis-core-backend/src/domain/skills/SUMMARY.md)                           | AI Context     | Owner-aware personal, workspace, team and org instruction bundles                                             |
| [knowledge-bases](ayunis-core-backend/src/domain/knowledge-bases/SUMMARY.md)         | AI Context     | Owner-aware personal, workspace, team and org document collections                                            |
| [ownership](ayunis-core-backend/src/domain/ownership/SUMMARY.md)                     | Ownership      | Shared owner types, owner-based access and owner constraints for skills, knowledge bases and recordings       |
| [recordings](ayunis-core-backend/src/domain/recordings/SUMMARY.md)                   | Meetings       | Meeting recordings owned by a user, workspace, team or the org: transcript, summary and search in chat        |
| [recording-templates](ayunis-core-backend/src/domain/recording-templates/SUMMARY.md) | Meetings       | Minutes templates owned by a user, workspace, team or the org, the built-in template and owners' defaults     |
| [sources](ayunis-core-backend/src/domain/sources/SUMMARY.md)                         | Documents      | File and URL data sources                                                                                     |
| [artifacts](ayunis-core-backend/src/domain/artifacts/SUMMARY.md)                     | Artifacts      | Versioned documents, diagrams and spreadsheets in chats, with Word, PDF, XLSX and CSV export                  |
| [documents](ayunis-core-backend/src/domain/documents/SUMMARY.md)                     | Word/PDF       | HTML to Word or PDF on an optional letterhead, and the organization's document typography defaults            |
| [letterheads](ayunis-core-backend/src/domain/letterheads/SUMMARY.md)                 | Letterheads    | Organization letterhead PDFs with margins and font overrides, and their sample-letter preview                 |
| [rag](ayunis-core-backend/src/domain/rag/SUMMARY.md)                                 | Retrieval      | Embeddings, chunking, semantic search                                                                         |
| [retrievers](ayunis-core-backend/src/domain/retrievers/SUMMARY.md)                   | Search         | File, URL, and internet search retrieval                                                                      |
| [storage](ayunis-core-backend/src/domain/storage/SUMMARY.md)                         | Files          | MinIO-based file storage                                                                                      |
| [mcp](ayunis-core-backend/src/domain/mcp/SUMMARY.md)                                 | Integrations   | Model Context Protocol server connections                                                                     |
| [transcriptions](ayunis-core-backend/src/domain/transcriptions/SUMMARY.md)           | Voice          | Audio transcription service                                                                                   |
| [speech](ayunis-core-backend/src/domain/speech/SUMMARY.md)                           | Voice          | Streams assistant messages as speech in a voice matching their language                                       |
| [usage](ayunis-core-backend/src/domain/usage/SUMMARY.md)                             | Metering       | Credit ledger: consumption by category, attribution and kind                                                  |
| [skill-templates](ayunis-core-backend/src/domain/skill-templates/SUMMARY.md)         | Blueprints     | Admin-managed skill templates with distribution modes                                                         |
| [academy](ayunis-core-backend/src/domain/academy/SUMMARY.md)                         | Learning       | Academy chapters, videos, learner confirmations, and completion                                               |
| [anonymization-settings](ayunis-core-backend/src/domain/anonymization-settings)      | Privacy Config | Org-level PII whitelist for anonymous mode                                                                    |
| [thread-pii-masks](ayunis-core-backend/src/domain/thread-pii-masks/SUMMARY.md)       | Privacy        | Per-thread PII mask dictionary for anonymous mode                                                             |
| [favorites](ayunis-core-backend/src/domain/favorites/SUMMARY.md)                     | Favorites      | User-owned ordered references resolved for navigation                                                         |
| [memory](ayunis-core-backend/src/domain/memory/SUMMARY.md)                           | AI Context     | Per-user key/value memory the assistant reads in every chat and writes itself (behind a feature flag)         |
| [workspaces](ayunis-core-backend/src/domain/workspaces/SUMMARY.md)                   | Folders        | Member-owned project folders ("Projekte") grouping chats with scoped skills, knowledge bases and instructions |
| [routines](ayunis-core-backend/src/domain/routines/SUMMARY.md)                       | Automation     | User-owned prompts that run unattended on the user's behalf, each run in a routine thread                     |
| [notifications](ayunis-core-backend/src/domain/notifications/SUMMARY.md)             | Inbox          | Per-user inbox of routine and organization notifications with media, read state and "Chat about this"         |
| [release-notes](ayunis-core-backend/src/domain/release-notes/SUMMARY.md)             | Release Notes  | Hourly copy of the Announcable release notes, shown as product updates with read state                        |
| [advent-calendar](ayunis-core-backend/src/domain/advent-calendar/SUMMARY.md)         | Seasonal       | 24 feature tips by super admins, one door a day from 1 December, behind a super-admin switch                  |
| [office-addins](ayunis-core-backend/src/domain/office-addins/SUMMARY.md)             | Office Add-ins | Outlook and Excel add-in manifests rendered for this deployment                                               |
| [connectors](ayunis-core-backend/src/domain/connectors/SUMMARY.md)                   | Connections    | Per-org connections to external products, encrypted credentials, one module per provider (flagged)            |
| [knowledge-base-sync](ayunis-core-backend/src/domain/knowledge-base-sync/SUMMARY.md) | Synced Sources | Knowledge base locations synced from an external system or a website; connector locations flagged             |
| [oparl](ayunis-core-backend/src/domain/oparl/SUMMARY.md)                             | Council Data   | Council information mirror (OParl), global data outside org scope, searched in chat by linked orgs (flagged)  |
| [environments](ayunis-core-backend/src/domain/environments/SUMMARY.md)               | Remote Systems | Remote environments org admins connect from their own infrastructure, and who may use them (flagged)          |

### IAM Modules — Identity & Access Management

| Module                                                                        | Summary            | Detail                                                                                |
| ----------------------------------------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------- |
| [authentication](ayunis-core-backend/src/iam/authentication/SUMMARY.md)       | User Auth          | Login, registration, JWT tokens, session handoff to token clients                     |
| [authorization](ayunis-core-backend/src/iam/authorization/SUMMARY.md)         | Access Control     | Role, permission & token-client route guards                                          |
| [permissions](ayunis-core-backend/src/iam/permissions/SUMMARY.md)             | RBAC               | Per-org role/permission grants (MANAGER/USER configurable)                            |
| [users](ayunis-core-backend/src/iam/users/SUMMARY.md)                         | Accounts           | User profiles and credentials                                                         |
| [orgs](ayunis-core-backend/src/iam/orgs/SUMMARY.md)                           | Tenants            | Multi-tenant organization management                                                  |
| [subscriptions](ayunis-core-backend/src/iam/subscriptions/SUMMARY.md)         | Billing            | Package and subscription management                                                   |
| [addons](ayunis-core-backend/src/iam/addons/SUMMARY.md)                       | Add-ons            | Per-org add-on activation managed by super admins                                     |
| [academy-access](ayunis-core-backend/src/iam/academy-access/SUMMARY.md)       | Access Gate        | Per-org KI-Schulung nach EU AI Act completion requirement for the chat surface        |
| [feature-flags](ayunis-core-backend/src/iam/feature-flags/SUMMARY.md)         | Feature Gate       | Per-org feature flags: org and platform settings, API gate, super admin API           |
| [quotas](ayunis-core-backend/src/iam/quotas/SUMMARY.md)                       | Limits             | Fair-use quotas and paid-call billing (credit admission and usage recording)          |
| [credit-limits](ayunis-core-backend/src/iam/credit-limits/SUMMARY.md)         | Limits             | Per-user, per-team, and per-API-key monthly credit allowances                         |
| [credit-rates](ayunis-core-backend/src/iam/credit-rates/SUMMARY.md)           | Pricing            | Named credits-per-euro values super admins assign to orgs; usage is billed at them    |
| [budget-alerts](ayunis-core-backend/src/iam/budget-alerts/SUMMARY.md)         | Alerts             | Budget-warning and budget-exhausted emails when credit budgets cross usage thresholds |
| [teams](ayunis-core-backend/src/iam/teams/SUMMARY.md)                         | Groups             | Team-based access control                                                             |
| [invites](ayunis-core-backend/src/iam/invites/SUMMARY.md)                     | Onboarding         | User invitation flows                                                                 |
| [trials](ayunis-core-backend/src/iam/trials/SUMMARY.md)                       | Trial Access       | Free trial management                                                                 |
| [legal-acceptances](ayunis-core-backend/src/iam/legal-acceptances/SUMMARY.md) | Compliance         | Terms acceptance tracking                                                             |
| [onboarding](ayunis-core-backend/src/iam/onboarding/SUMMARY.md)               | Onboarding         | Per-user onboarding progress and onboarding stage                                     |
| [hashing](ayunis-core-backend/src/iam/hashing/SUMMARY.md)                     | Security           | Password hashing                                                                      |
| [ip-allowlist](ayunis-core-backend/src/iam/ip-allowlist/SUMMARY.md)           | Network Security   | Per-organization IP allowlist enforcement                                             |
| [sso](ayunis-core-backend/src/iam/sso/SUMMARY.md)                             | Federated Identity | Municipal SSO connections and broker identity mappings                                |

### Infrastructure & Support

| Module                                                          | Summary               | Detail                                                                 |
| --------------------------------------------------------------- | --------------------- | ---------------------------------------------------------------------- |
| [common](ayunis-core-backend/src/common/SUMMARY.md)             | Shared Infrastructure | Base classes, utilities, cross-cutting concerns                        |
| [integrations](ayunis-core-backend/src/integrations/SUMMARY.md) | External Integrations | External subscription synchronization, metrics, webhooks, Connect auth |
| [admin](ayunis-core-backend/src/admin/SUMMARY.md)               | Platform Admin        | Super admin routes for platform management                             |
| [app](ayunis-core-backend/src/app/SUMMARY.md)                   | Bootstrap             | Application initialization                                             |
| [config](ayunis-core-backend/src/config/SUMMARY.md)             | Configuration         | Environment config modules                                             |
| [db](ayunis-core-backend/src/db/SUMMARY.md)                     | Database              | Migrations, fixtures, TypeORM setup                                    |
| [cli](ayunis-core-backend/src/cli/SUMMARY.md)                   | Commands              | CLI utilities for ops                                                  |

---

## Frontend (React + Feature-Sliced Design)

The workspace [`@ayunis/chat`](packages/chat/README.md) package is the chat
built once for every surface: an engine without UI (`@ayunis/chat/engine`),
which reaches the backend only through an injected `ChatClient`, and small
composable parts (`@ayunis/chat/ui`). It ships no screens, and its
[`deps:check`](packages/chat/ARCHITECTURE.md#dependency-direction) keeps the
engine free of UI and the package free of hosts and surface names. Each
surface composes its own screens from the parts. The
[Outlook](apps/outlook/src/outlook/SUMMARY.md) and
[Excel](apps/excel/src/excel/SUMMARY.md) apps render one Office chat pane from
[`@ayunis/office-addin`](packages/office-addin/SUMMARY.md); they own only
their Office tools, starters, greeting and current item. The web app composes
its new chat, conversation, history and embedded composers in
`ayunis-core-frontend`, and keeps its Web-only features there: workspaces,
favorites, onboarding, breadcrumbs, tour targets, unread notifications and
product updates, the artifact panel and the context hint. Each host mounts the
package's session runtime (`ChatRuntimeProvider` from `@ayunis/chat/engine`)
once at its app or pane root, which holds every run of the session. The web
app and the Office apps build separately and are served by the same backend
image. [`@ayunis/visual-answers`](packages/visual-answers/SUMMARY.md) defines
the cards, lists, charts and other visuals an answer's Markdown may contain: the
parser the chat uses and the reference the backend puts into the web chat's
prompt.

📁 **[`ayunis-core-frontend/src/`](ayunis-core-frontend/src/SUMMARY.md)**

Application-independent components and theme tokens live in the private
[`@ayunis/ui`](packages/ui/README.md) workspace package. The frontend's
`shared` layer contains application-aware shared components and consumes the UI
package as its design-system foundation.

The [`@ayunis/api-client`](packages/api-client/README.md) workspace package
owns the OpenAPI schema and generated requests and React Query hooks. The web
and Outlook entry points each configure their request transport before mounting
the app. The same transport handles streaming and generated requests.

| Layer                                                    | Summary                           | Detail                                           |
| -------------------------------------------------------- | --------------------------------- | ------------------------------------------------ |
| [pages](ayunis-core-frontend/src/pages/SUMMARY.md)       | Routes                            | Auth, chat, skills, knowledge bases, settings    |
| [features](ayunis-core-frontend/src/features/SUMMARY.md) | Business Logic                    | Theme, language, models, usage tracking          |
| [widgets](ayunis-core-frontend/src/widgets/SUMMARY.md)   | Composites                        | Sidebar, chat input, markdown renderer           |
| [shared](ayunis-core-frontend/src/shared/SUMMARY.md)     | Shared application infrastructure | API transport setup, i18n, app-aware components  |

---

## Key Architectural Patterns

### Hexagonal Architecture (Backend)

```text
┌──────────────────────────────────────────────────────────────┐
│                        Presenters                            │
│                   (HTTP Controllers)                         │
├──────────────────────────────────────────────────────────────┤
│                        Application                           │
│              (Use Cases, Ports, Commands)                    │
├──────────────────────────────────────────────────────────────┤
│                         Domain                               │
│                  (Entities, Value Objects)                   │
├──────────────────────────────────────────────────────────────┤
│                      Infrastructure                          │
│              (Repositories, External APIs)                   │
└──────────────────────────────────────────────────────────────┘
```

- **Domain entities**: Pure TypeScript, no TypeORM decorators
- **Ports**: Abstract classes in `application/ports/`
- **Adapters**: Concrete implementations in `infrastructure/`
- **Records**: TypeORM entities in `infrastructure/persistence/postgres/schema/`

#### Backend architecture rules

A **module** is `src/domain/<m>` or `src/iam/<m>`; the submodules under
`src/domain/rag/*` and `src/domain/retrievers/*` are modules of their own.
Connector providers (`src/domain/connectors/providers/*`) belong to connectors
for rule 1 and are modules of their own for rules 2–5. `testing/` fixture
folders, `*.module.ts` wiring (covered by the export rule) and nested
sub-hexagons under `infrastructure/adapters/<name>/application/` are exempt.

1. **Modules talk through use cases.** From another module, code may import
   only its `application/use-cases/**` (with commands, queries and results),
   `domain/**`, error files at the root of `application/`,
   `application/events|models|guards|decorators/**`,
   `infrastructure/persistence/**/schema/*.record.ts`,
   `infrastructure/persistence/**/mappers/**`, `presenters/http/**/dtos/**`,
   `presenters/http/**/mappers/**`, and anything under `src/domain/ownership/`.
   A module's root Nest module (a `*.module.ts` at the module root) exports
   only its own use cases and guards, root modules (its own or another
   module's), third-party Nest modules and providers from `src/common`.
2. **Layers.** `domain/` imports no `application/`, `infrastructure/` or
   `presenters/`. `application/` imports no `infrastructure/` or
   `presenters/`; `application/ports/` imports no use cases or services.
   `presenters/` imports no `infrastructure/`, ports or services.
   `infrastructure/` imports no `presenters/` or services, and only inbound
   adapters (`queue/`, `tasks/`, passport strategies in
   `adapters/strategies/`) call use cases. `src/common` imports nothing
   from `src/domain` or `src/iam`.
3. **Folder names.** A module root holds only `application/`, `domain/`,
   `infrastructure/`, `presenters/`, `testing/`, `SUMMARY.md` and
   `*.module.ts`. The first level below each layer is fixed: `application/`
   holds `use-cases`, `services`, `ports`, `models`, `events`, `listeners`,
   `guards`, `decorators`, `util` and, directly, only `*.errors.ts` /
   `*.error.ts`; `infrastructure/` holds `persistence`, `queue`, `tasks`,
   `adapters`; `presenters/` holds `http`. `domain/` is free-form.
4. **File suffixes**, at any depth below the folder: `use-cases/<name>/` →
   `<name>.use-case.ts`, `.command.ts`, `.query.ts`, `.result.ts`;
   `services/` → `.service`, `.registry`, `.factory`, `.handler`, `.policy`,
   `.capability`, `.adapter`, `.provider` or `.mapper.ts`; `ports/` →
   `.port.ts`; `models/` → `.model.ts`; `events/` → `.event.ts`;
   `listeners/` → `.listener.ts`; `guards/` → `.guard.ts`; `decorators/` →
   `.decorator.ts`; `util/` → `.util.ts`; `persistence/**/schema/` →
   `.record.ts`; `persistence/**/mappers/` and `presenters/http/**/mappers/`
   → `.mapper.ts`; `infrastructure/tasks/` → `.task.ts`; files directly in
   `presenters/http/` → `.controller.ts`; `presenters/http/**/dtos/` →
   `.dto.ts`.
5. **Entity state.** Business rules live in `domain/`, as entity methods or
   pure functions. `application/` never assigns a field of a class declared in
   a module's `domain/`; it calls a method that applies the rule.

`pnpm run deps:check` in `ayunis-core-backend` enforces them in pre-commit and
CI: dependency-cruiser (`.dependency-cruiser.cjs`) checks rules 1 and 2, and
`scripts/check-architecture.ts` checks the export rule and rules 3 to 5. A
violation fails the check unless it is in a baseline of known violations
(`.dependency-cruiser-known-violations.json`,
`.architecture-known-violations.json`). Only rule 5 has entries: the
assignments that existed when it was added. Never add an entry to get a change
through; the baselines exist only so a new rule can land before the code that
violates it is fixed. Remove fixed entries with `pnpm run deps:baseline`.

### Feature-Sliced Design (Frontend)

```text
pages → widgets → features → shared
  ↓        ↓         ↓          ↓
Routes  Composites  Logic    Primitives
```

Import rules: layers only depend on layers to their right.

### Authorization & RBAC

Two independent axes gate every request, both bound globally as `APP_GUARD`s in
[`iam.module.ts`](ayunis-core-backend/src/iam/iam.module.ts) (order is
load-bearing):

- **Role** — `UserRole` is `ADMIN | MANAGER | USER` (org-level, on the user).
  `@Roles(...)` + `RolesGuard` do a plain OR-match. `SystemRole`
  (`super_admin`) is a separate platform axis via `@SystemRoles` +
  `SystemRolesGuard`.
- **Permission** — fine-grained capabilities (`manage_teams`,
  `assign_users_to_teams`, `manage_skills`, `install_marketplace_skills`,
  `manage_team_skills`, `manage_org_skills`, `manage_knowledge_bases`,
  `manage_team_knowledge_bases`, `manage_org_knowledge_bases`,
  `manage_routines`, `install_marketplace_routines`, `manage_recordings`, `manage_team_recordings`,
  `manage_org_recordings`, `manage_workspace`, `manage_workspace_members`)
  that org admins grant **per role, per org**. `@RequirePermission(Permission.X)` +
  `PermissionsGuard` → `HasPermissionUseCase`; the `manage_team_*`/`manage_org_*` skill and knowledge-base permissions
  decide who may create and manage team- and org-owned skills and knowledge
  bases. **ADMIN implicitly holds every permission**;
  MANAGER/USER hold what the org's matrix grants (each must keep ≥1). Grants
  live in the per-org `role_permissions` table; new orgs are seeded and existing
  orgs backfilled to preserve pre-RBAC access. See
  [permissions/SUMMARY.md](ayunis-core-backend/src/iam/permissions/SUMMARY.md).
- **Team role** — each team membership also carries a `UserRole`. In that
  team, a member holds the permissions of their org role plus those of their
  team role (team `ADMIN` ⇒ every permission, team `MANAGER`/`USER` ⇒ that row
  of the matrix). Routes on `/teams/:id/…` use `@RequireTeamPermission(...)` +
  `TeamPermissionsGuard`, and team-owned skills and knowledge bases accept the
  team-scoped `manage_team_skills` / `manage_team_knowledge_bases` permissions. See [teams/SUMMARY.md](ayunis-core-backend/src/iam/teams/SUMMARY.md).
- **Workspace role** — each workspace membership carries a `UserRole`, and
  only that role counts inside the workspace: workspace `ADMIN` ⇒ every
  workspace permission plus changing roles and deleting the workspace, workspace
  `MANAGER`/`USER` ⇒ the workspace permissions (`manage_workspace`,
  `manage_workspace_members`) of that row of the matrix. The org role grants
  nothing there, and non-members, org admins included, get 404. Workspace
  skills and knowledge bases are gated by `manage_workspace` instead of
  `manage_skills` / `manage_knowledge_bases`, so those write routes check the
  owner's permission in the authorization services rather than on the route;
  the same goes for improving skill text in a workspace's skill editor.
  Members are added directly from the organization, without invitations.
  Any member may leave; removing others needs `manage_workspace_members`,
  only admins remove admins, and the last admin can neither leave nor be
  removed. Removed members keep their chats in the workspace but cannot open
  them until added again.
  The frontend hides workspace controls from the `role` and `permissions`
  that every workspace response carries.
  See [workspaces/SUMMARY.md](ayunis-core-backend/src/domain/workspaces/SUMMARY.md).

**Reads stay open** — only manage (write) endpoints are permission-gated;
per-entity visibility (ownership, team/org membership) is enforced separately
inside the use cases, so a member without `manage_*` can still read team and
org resources they belong to.

**Frontend enforcement mirrors, never replaces, the backend.** Any authenticated
user reads their effective permissions from `GET /permissions/me`; the
[`permissions` feature](ayunis-core-frontend/src/features/permissions) exposes
`useMyPermissions()` and `<PermissionGate>` to hide controls a member can't use
(create/edit/delete buttons, empty-state CTAs) and to permission-filter
the admin-settings sidebar + route guard. The backend still 403s regardless.

**Adding a new permission:**

1. Add the value to the `Permission` enum
   (`permissions/domain/value-objects/permission.enum.ts`). The API returns
   grants only — labels, grouping and display order are a frontend concern
   (`roles-settings/lib/catalog.ts` + the `admin-settings-roles` locales).
2. Generate an enum-alter migration (the column is a Postgres enum) and, if the
   default should change, update `DEFAULT_ROLE_PERMISSIONS` + the backfill.
3. Gate the relevant endpoints with `@RequirePermission(Permission.X)`.
4. (Optional) hide the matching UI controls with `<PermissionGate permission="x">`.
5. Regenerate the API client so the enum reaches the frontend.

---

## Quick Navigation

- **Adding a backend feature**: Start at the relevant domain module's SUMMARY.md
- **Adding a frontend page**: See [pages/SUMMARY.md](ayunis-core-frontend/src/pages/SUMMARY.md)
- **Understanding authentication end to end**: [Authentication architecture](docs/architecture/authentication.md)
- **Understanding authorization**: [authorization](ayunis-core-backend/src/iam/authorization/SUMMARY.md) + [permissions](ayunis-core-backend/src/iam/permissions/SUMMARY.md) (RBAC — see "Authorization & RBAC" above)
- **AI execution flow**: [threads](ayunis-core-backend/src/domain/threads/SUMMARY.md) → [runs](ayunis-core-backend/src/domain/runs/SUMMARY.md) → [messages](ayunis-core-backend/src/domain/messages/SUMMARY.md)

Backend transaction enrollment and review checklist: [TRANSACTIONS.md](ayunis-core-backend/TRANSACTIONS.md).

Billing providers are isolated behind Ayunis Connect. Connect reads and translates
canonical provider state and reconciles missed notifications. Core's
`integrations/core-connect/subscription-sync` accepts validated, provider-neutral access
snapshots through its service-authenticated SDK API. It owns local subscription
and Academy rules, transactional ownership and revision fencing, plus durable
outbound Core events. Generic expiring leases coordinate Connect reconciliation
workers without introducing a second database. Authentication is a separate sibling module at `integrations/core-connect/auth`.
The sync records use provider-neutral `subscription_sync_*` table names.
