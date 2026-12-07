# Chat Settings Module

Chat configuration at user and organization scope. Contains the **user system prompt** feature — a personal system prompt that gets injected into every AI conversation — the **org system prompt** feature — an organization-wide system prompt set by org admins and injected into all conversations of the org's users — and **org chat settings**, an organization-wide toggle that controls whether internet access (web search + website content tools) is offered to the AI assistant.

## Domain Entities

- **`UserSystemPrompt`** — A user's custom system prompt (`id`, `userId`, `systemPrompt`, `createdAt`, `updatedAt`). One per user, upsert semantics. The user writes it in settings. An onboarding chat writes it too (`set_user_instructions`, through the exported `UpsertUserSystemPromptUseCase`) when the run has no memory; with memory, personal details learned there go to memory instead. Its maximum length is `USER_SYSTEM_PROMPT_MAX_LENGTH`. The removed personalization card saved `-` when skipped, and a migration deleted those placeholders.
- **`OrgSystemPrompt`** — An organization-wide system prompt (`id`, `orgId`, `systemPrompt`, `createdAt`, `updatedAt`). One per org, upsert semantics.
- **`OrgChatSettings`** — Organization-wide chat configuration (`id`, `orgId`, `internetSearchEnabled`, `anonymousModeByDefault`, `createdAt`, `updatedAt`). One per org, atomic partial upsert semantics. `anonymousModeByDefault` defaults to `false`; admins can enable it and users can opt out per new chat. Existing threads are unchanged. `internetSearchEnabled` defaults to `true` (internet access on); when `false`, the runs module omits the web search and website content tools from all of the org's conversations.

## Ports

- **`UserSystemPromptsRepository`** — `findByUserId`, `upsert`, `deleteByUserId`
- **`OrgSystemPromptsRepository`** — `findByOrgId`, `upsert`, `deleteByOrgId`
- **`OrgChatSettingsRepository`** — `findByOrgId`, `upsert`

## Use Cases

- **`GetUserSystemPromptUseCase`** — Retrieves the user's system prompt (returns `null` if not set)
- **`UpsertUserSystemPromptUseCase`** — Creates or replaces the user's system prompt
- **`DeleteUserSystemPromptUseCase`** — Deletes the user's system prompt (idempotent)
- **`GetOrgSystemPromptUseCase`** — Retrieves the org's system prompt for the current org from context (returns `null` if not set)
- **`UpsertOrgSystemPromptUseCase`** — Creates or replaces the org's system prompt
- **`DeleteOrgSystemPromptUseCase`** — Deletes the org's system prompt (idempotent)
- **`GetOrgChatSettingsUseCase`** — Retrieves the org chat settings for the current org from context; returns a default (internet access enabled) entity when nothing is stored
- **`UpsertOrgChatSettingsUseCase`** — Creates or partially updates org chat settings, preserving omitted fields even under concurrent updates

## Infrastructure

- **`LocalUserSystemPromptsRepository`** — TypeORM implementation backed by `user_system_prompts` table
- **`UserSystemPromptRecord`** — TypeORM entity with unique index on `userId`
- **`UserSystemPromptMapper`** — Domain ↔ Record conversion
- **`LocalOrgSystemPromptsRepository`** — TypeORM implementation backed by `org_system_prompts` table
- **`OrgSystemPromptRecord`** — TypeORM entity with unique index on `orgId` and FK to `orgs` (cascade delete)
- **`OrgSystemPromptMapper`** — Domain ↔ Record conversion
- **`LocalOrgChatSettingsRepository`** — TypeORM implementation backed by `org_chat_settings` table
- **`OrgChatSettingsRecord`** — TypeORM entity with unique index on `orgId` and FK to `orgs` (cascade delete)
- **`OrgChatSettingsMapper`** — Domain ↔ Record conversion

## HTTP API

Controllers: `ChatSettingsController` (user self-service), `OrgSystemPromptController` (admin-only org routes), and `OrgChatSettingsController` (member-readable chat-start defaults and admin-only org settings) — all base path `/chat-settings`, tag `Chat Settings`

| Method | Path                                 | Description                                                  |
| ------ | ------------------------------------ | ------------------------------------------------------------ |
| GET    | `/chat-settings/system-prompt`       | Get user's system prompt                                     |
| PUT    | `/chat-settings/system-prompt`       | Set/update user's system prompt                              |
| DELETE | `/chat-settings/system-prompt`       | Delete user's system prompt                                  |
| GET    | `/chat-settings/org-system-prompt`   | Get org-wide system prompt (org admin only)                  |
| PUT    | `/chat-settings/org-system-prompt`   | Set/update org-wide system prompt (org admin only)           |
| DELETE | `/chat-settings/org-system-prompt`   | Delete org-wide system prompt (org admin only)               |
| GET    | `/chat-settings/chat-start-defaults` | Read only anonymous-mode default (authenticated org members) |
| GET    | `/chat-settings/org-chat-settings`   | Get org-wide chat settings (org admin only)                  |
| PUT    | `/chat-settings/org-chat-settings`   | Set/update org-wide chat settings (org admin only)           |

## Exports

- `GetUserSystemPromptUseCase` — Used by the runs module to inject user instructions into the system prompt
- `GetOrgSystemPromptUseCase` — Used by the runs module to inject organization instructions into the system prompt
- `GetOrgChatSettingsUseCase` — Used by the runs module to decide whether internet access (web search + website content) tools are offered

## Future

- Personal default models live in `default_model_selections` (`models` module, AYC-441) next to team and org defaults; they are no longer a candidate to move here.
