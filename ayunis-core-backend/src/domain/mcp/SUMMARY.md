Protocol Integrations
Model Context Protocol server connections and capability discovery

MCP integrations connect external tool servers to the platform using the Model Context Protocol. Organizations configure predefined, custom, or marketplace integrations with authentication, then discover available tools, resources, and prompts.

The MCP module manages connections to external Model Context Protocol servers at the organization level. Core entities include `McpIntegration` (abstract base with predefined, custom, and marketplace subtypes), `SchemaConfiguredMcpIntegration` (shared org/user configuration schema behavior for custom and marketplace integrations), `McpIntegrationUserConfig` (per-user configuration values), and the per-user OAuth entities `McpOAuthClientRegistration`, `McpOAuthUserToken`, and `McpOAuthPendingSession`, plus `McpToolAllowance` (a user's "always allow" for one upstream MCP tool name of one integration; unique per user, integration and tool name, deleted with the user or the integration). `McpTool`, `McpResource`, and `McpPrompt` are ephemeral entities fetched from remote servers, not persisted locally. `McpTool.fileParams` carries the tool's `_meta["openai/fileParams"]` declaration (top-level input field names the server expects as files) unchanged; the module does not interpret it against the schema. A missing declaration, or one that is not an array of strings, means no file fields; a malformed one logs a warning naming the integration and tool. Predefined integrations use the authentication entity hierarchy; custom and marketplace integrations map typed organization/user config fields to HTTP headers. Every integration can carry optional admin-maintained `instructions` (at most 10,000 characters, blank normalizes to `null`); the runs module adds them to the system prompt when that integration contributed at least one tool or resource. OAuth schemas use `authType: OAUTH` plus an `oauth` configuration, normalize scopes, and reserve the Authorization header for OAuth bearer tokens. Migration `1785752072933-BackfillLegacyCustomMcpIntegrations` converts supported legacy custom authentication rows into the schema-configured representation; unsupported or malformed legacy rows fail the migration instead of being silently changed.

**Business rules** live in `domain/`:

- `SchemaConfiguredMcpIntegration` — whether users must sign in or enter their own details (`requiresUserAuthorization`) and whether a user has done so (`isAuthorizedFor`: required fields filled and, for OAuth, a token that is valid or refreshable, `McpOAuthUserToken.isUsable`)
- `integration-config-schema.ts` — a schema has unique field keys and unique headers per scope (`assertValidConfigSchema`), values use only its keys (`assertKnownConfigKeys`), and required fields are filled (`assertRequiredConfigValues`)
- Server URL — editable for custom integrations and where the customer provides it, and a static OAuth client must be replaced with it (`SchemaConfiguredMcpIntegration.assertServerUrlChangeAllowed`, `changeServerUrl`); `marketplace-server-url.ts` decides the URL at installation
- `config-schema-change.ts` — an edited schema keeps its authentication method and the type and scope of existing fields (`assertCompatibleSchemaChange`); removed fields and, with a new server URL, all secrets are cleared for every user (`clearedUserFieldKeys`)
- `config-value-merge.ts` — which config value wins: fixed by the schema, provided, or stored. An empty secret keeps the organization's stored secret but clears a user's own
- `oauthClientViolation` — when static OAuth client data is required or refused

**Use Cases:**

- `CreateMcpIntegrationUseCase` — Creates predefined integrations or schema-configured custom integrations
- `InstallMarketplaceIntegrationUseCase` — Installs a marketplace integration by identifier, persisting org-level config values and config schema. Entries marked `customerProvidesServerUrl` require an http(s) `serverUrl` from the organization (stored with the flag and `serverUrlHint`); entries with a fixed URL reject one
- `GetMcpIntegrationUseCase` — Fetches a single integration by ID
- `FindMcpIntegrationUseCase` — Loads an integration by ID, or `null`, without checking its organization; the skills module uses it to tell a missing, disabled or foreign integration apart before assigning one to a skill (exported)
- `ListOrgMcpIntegrationsUseCase` — Lists all integrations for the current org
- `ListAvailableMcpIntegrationsUseCase` — Lists enabled integrations for the current org
- `UpdateMcpIntegrationUseCase` — Updates integration settings (name, credentials, org config values, instructions, etc.). Omitted `instructions` keep the stored text; `null` or a blank string removes it. The server URL is editable for custom integrations and customer-provided marketplace integrations; changing it clears every user's saved secret fields (non-secret values are kept) in the same transaction, signs every user out of an OAuth integration, and requires a static OAuth client to be replaced in the same request
- `DeleteMcpIntegrationUseCase` — Deletes an integration and its associated user configs
- `EnableMcpIntegrationUseCase` / `DisableMcpIntegrationUseCase` — Toggles integration enabled state
- `ValidateMcpIntegrationUseCase` — Validates connection to the MCP server
- `ListPredefinedMcpIntegrationConfigsUseCase` — Lists available predefined integration configurations
- `DiscoverMcpCapabilitiesUseCase` — Discovers tools (including their declared file fields), resources, and prompts with a 10-second request and connection budget so an unavailable integration cannot delay run preparation for the full 30-second validation/runtime-operation timeout
- `ExecuteMcpToolUseCase` — Executes a tool on a remote MCP server. An optional cancel signal is passed to the SDK request (not to the pooled connection); a cancelled call rejects with the signal's reason instead of a soft failure, timeout, or outage error
- `RetrieveMcpResourceUseCase` — Retrieves a resource from a remote MCP server
- `GetMcpPromptUseCase` — Fetches a prompt from a remote MCP server
- `SetUserMcpConfigUseCase` — Saves per-user config values for a schema-configured integration
- `DeleteUserMcpConfigUseCase` — Removes only the current user’s saved config and invalidates their connection/cache without contacting the provider
- `GetUserMcpConfigUseCase` — Retrieves per-user config values (with secret masking)
- `AllowMcpToolUseCase` — Always allows an upstream MCP tool of an integration of the current org for the current user; allowing an already-allowed tool changes nothing (exported)
- `FindMcpToolAllowancesUseCase` — Loads the current user's allowances for a set of integrations in one query (exported)
- `ListMcpToolAllowancesUseCase` — Lists the current user's allowances with integration name and logo
- `RemoveMcpToolAllowanceUseCase` — Removes one of the current user's allowances; another user's or an unknown entry is `MCP_TOOL_ALLOWANCE_NOT_FOUND` (404)
- `AuthorizeMcpOAuthUseCase`, `CompleteMcpOAuthUseCase`, `DisconnectMcpOAuthUseCase` — Per-user OAuth endpoints; delegate to `McpOAuthAuthorizationService`
- `IsMcpOAuthClientConfiguredUseCase` — Whether a schema-configured integration has a static OAuth client registered; fills `oauthClientConfigured` in integration responses

**Notifications:** `McpIntegrationAddedNotifier` tells every org member except the caller in their inbox (the notifications module's `NotifyUsersUseCase`, one insert) that `CreateMcpIntegrationUseCase` or `InstallMarketplaceIntegrationUseCase` added an integration they have to set up themselves (`SchemaConfiguredMcpIntegration.requiresUserAuthorization`: user fields that need input, or per-user OAuth). Predefined integrations and integrations without per-user setup notify nobody, and so do re-enabling (`EnableMcpIntegrationUseCase`) and later updates. Sending is best effort: a failure is logged and the integration stays. Deleting an integration deletes its notifications by cascade; disabling keeps them. The module imports the **users** module for the org's user IDs.

**Services:**

- `McpClientService` — Handles authenticated server communication through the MCP SDK adapter and forwards caller-selected capability-list timeout budgets; classified transport failures retain privacy-safe integration, organization, server host, operation, timeout, and underlying error diagnostics
- `connectMcpClient` — Opens SDK connections with protocol version negotiation (a `server/discover` probe limited to 3 seconds); when a server accepts the probe without answering, it reconnects with the legacy `initialize` handshake within the remaining connection budget and logs a warning. Other negotiation failures, including authorization errors, are not retried
- `McpClientPoolService` — Pools SDK connections per tenant, integration, user, configuration, and connection timeout budget; keeps at most 100 idle clients and invalidates sessions when integration or user credentials change
- `McpConnectionHealthService` — Records sanitized per-user connection observations asynchronously against personal credential and OAuth authorization revisions (automatic token refresh preserves the revision; successful interactive authorization replaces it), without waiting on persistence before returning MCP results/errors; settings ignore stale observations after credential/schema changes
- `McpCapabilityCacheService` — In-process TTL cache for discovered capabilities (per integration and user); invalidated on integration update, delete, and user-config changes
- `McpConfigService` — Encrypts the secrets among new organization/user config values and leaves stored ones as they are
- `ConnectionValidationService` — Runs the central connection test after creating, installing or updating an integration and stores the resulting status. Integrations with `requiresUserAuthorization` (required user fields or per-user OAuth) are not tested and keep their status, `pending` after creation
- `McpOAuthAuthorizationService` — Starts and completes per-user OAuth authorization and disconnects grants; transport failures during discovery, authorization, or token exchange surface as `McpOAuthServerUnreachableError` (502) with a privacy-safe `{ integrationId, stage, code }` log line; non-JSON responses (HTML login/error pages, malformed JSON), including HTTP error bodies consumed by the SDK, surface as `McpOAuthInvalidResponseError` (502) naming the failing request stage, with a `{ integrationId, stage, status, contentType }` log line; a 404 for the protected-resource metadata document surfaces as `McpOAuthMetadataMissingError` (400, not reported to AppSignal); valid JSON OAuth errors and metadata discovery fallbacks remain SDK-owned, and classified errors do not retain body-bearing SDK causes
- `McpOAuthClientConfigurationService` — Validates static client configuration and invalidates issuer-bound OAuth state when it changes; `resetAuthorization` drops all grants, pending sessions, and client registrations of an integration
- `McpOAuthProviderFactory` — Implements `McpOAuthProviderFactoryPort` and the SDK OAuth provider with durable discovery, registration, PKCE, tokens, and locked refresh
- `McpOAuthFetchService` — Applies HTTPS, private-address, DNS-pinning, and same-origin redirect protections to every server-side OAuth request and all MCP transport requests on cloud deployments

**Ports:**

- `McpIntegrationsRepository` — Persistence port for MCP integrations
- `McpConnectionObservationRepositoryPort` — Orders per-user runtime health observations atomically and loads them in a batch for settings
- `McpIntegrationUserConfigRepository` — Persistence port for per-user config values
- `McpToolAllowanceRepositoryPort` — Per-user tool allowances; inserts ignore an existing (user, integration, tool name) entry, and reads and deletes are scoped to the user
- `McpClientPort` — Abstract port for MCP server communication
- `McpCredentialEncryptionPort` — Abstract port for credential encryption/decryption
- `McpOAuthClientRegistrationRepositoryPort` — Issuer-bound dynamic registrations and one unbound static registration per integration
- `McpOAuthUserTokenRepositoryPort` — Encrypted per-user tokens with a pessimistic-lock transaction seam for refresh
- `McpOAuthPendingSessionRepositoryPort` — Encrypted PKCE sessions with atomic single-use state consumption
- `McpOAuthFetchPort` — Guarded outbound request boundary used by OAuth discovery, registration, token, transport, and revocation flows
- `McpOAuthProviderFactoryPort` — Creates the SDK OAuth client provider that `McpOAuthAuthorizationService` passes to the SDK's `auth()` flow

**Presenters:**

- `McpIntegrationsController` — REST controller exposing:
  - `POST /mcp-integrations/predefined` — Create predefined integration (admin)
  - `POST /mcp-integrations/custom` — Create custom integration (admin)
  - `POST /mcp-integrations/install-from-marketplace` — Install marketplace integration (admin)
  - `GET /mcp-integrations` — List org integrations (admin)
  - `GET /mcp-integrations/available` — List enabled integrations
  - `GET /mcp-integrations/predefined/available` — List predefined configs (admin)
  - `GET /mcp-integrations/:id` — Get integration by ID (admin)
  - `PATCH /mcp-integrations/:id` — Update integration (admin)
  - `DELETE /mcp-integrations/:id` — Delete integration (admin)
  - `POST /mcp-integrations/:id/enable` — Enable integration (admin)
  - `POST /mcp-integrations/:id/disable` — Disable integration (admin)
  - `POST /mcp-integrations/:id/validate` — Validate connection (admin)
  - `GET /mcp-integrations/:id/user-config` — Get user config (user, admin)
  - `PATCH /mcp-integrations/:id/user-config` — Verify candidate credentials with an isolated MCP client, then atomically save current-user config (user, admin); OAuth field saves retain their separate authorization flow
  - `DELETE /mcp-integrations/:id/user-config` — Remove current-user credentials without contacting the provider (user, admin)
  - `POST /mcp-integrations/:id/oauth/authorize` — Start per-user OAuth authorization
  - `POST /mcp-integrations/oauth/complete` — Complete a pending OAuth authorization
  - `DELETE /mcp-integrations/:id/oauth/authorization` — Revoke and remove the current user's OAuth grant
- `McpToolAllowancesController` — The current user's always-allowed MCP tools (no create endpoint; entries are added by confirming a tool call in the chat):
  - `GET /mcp-tool-allowances` — List the current user's always-allowed tools
  - `DELETE /mcp-tool-allowances/:id` — Remove one of them (404 for another user's or an unknown entry)
- `McpOAuthMetadataController` — Public OAuth client metadata:
  - `GET /mcp-integrations/oauth/client-metadata.json` — Client ID Metadata Document derived from public URLs

**Module Dependencies:**

- **marketplace** — `InstallMarketplaceIntegrationUseCase` uses `GetMarketplaceIntegrationUseCase` to fetch integration metadata from the marketplace

**Dependent Modules:**

- **agents** — Uses MCP integration assignment for agent tool access
- **routines** — Checks a routine's integrations with `ListAvailableMcpIntegrationsUseCase` and `DiscoverMcpCapabilitiesUseCase`
- **tools** — Wraps discovered MCP tools, resources, and prompts as executable tool entities
