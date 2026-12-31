# Skills Module

## Purpose

Skills are reusable instruction and resource bundles that an AI assistant can activate during a conversation. A skill has exactly one owner: a user (`PersonalSkill`), a workspace (`WorkspaceSkill`), a team (`TeamSkill`) or the organization (`OrgSkill`). The database enforces this with `CHK_skills_single_owner` (`num_nonnulls` over `userId`, `workspaceId`, `teamId`, `orgId`), and names are unique per owner.

## Where the rules live

Rules about one skill are methods on it:

- `owner` (a `ResourceOwnerRef`, defined per subclass) and `isOwnedBy`.
- `canLinkKnowledgeBase`: only knowledge bases of the same owner; a personal skill may use any personal knowledge base the user can read.
- `withSource`, `withKnowledgeBase` and `withMcpIntegration` (nothing is linked twice), `withoutKnowledgeBase` and `withoutMcpIntegration` (only linked ones can be removed). Like `withUpdates` they return a changed copy.

The other rules are functions in `domain/`:

- `skill-owner-change.ts` (`planOwnerChange`): what a skill keeps when it moves, which state it takes over and which links it loses.
- `skill-pinning.ts` (`assertPinnable`, `initialSkillState`): only active skills can be pinned, and a skill pinned on creation starts active. The repository repeats the check in its atomic update.
- `skill-environment.ts` (`environmentRequirement`): what the skill's remote environment means for a chat (already attached, another one attached, not accessible, offline or requestable).
- `skill-name.ts` (`assertNameAvailable`, `nameCandidate`): names are unique per owner, and a taken one gets the suffix " 2", " 3" and so on where a number is allowed.
- `skill-source-capacity.ts` (`assertSourceCapacity`): at most 20 sources. `withSource` uses it, uploads check it before any processing starts, and the repository repeats it under the row lock.

Errors these rules throw live in `domain/skills.errors.ts`, the others in `application/skills.errors.ts`.

Use cases and services check access, load the facts these rules need and hold the locks.

## Ownership and authorization

- Personal skills are accessible only to their owner.
- Workspace reads, writes, and trusted execution delegate to the workspace module's exported access capabilities. Writes to workspace skills (create, edit, delete, sources, knowledge-base relations, activation, pin) take `manage_workspace` as resolved for the caller's workspace role, not `manage_skills`.
- The skill write routes carry no route-level `manage_skills` guard, so it cannot block workspace skills; `SkillAuthorizationService` checks the owner's permission instead: `manage_skills` for personal skills, the collective policy below for team and org skills, and the workspace write capability for workspace skills. Marketplace install and owner changes keep the route guard; improve-text checks in `SkillAuthorizationService.requireTextImprovement` (see below).
- ID-based operations load the persisted skill first and derive its owner. Clients never supply owner IDs for detail, mutation, state, relation, or source operations.
- Workspace authorization failures are exposed as `SkillNotFoundError`, so resource existence is not leaked.
- Team and org skills (`CollectiveSkill`) are read by team members and organization members respectively. Managing them (edit, delete, activation, pin, sources, relations) takes the audience's permission: `manage_team_skills` as resolved for the user's role in that team (so team admins qualify) plus membership, or `manage_org_skills`. Managing them also takes the org-wide `manage_skills`. The policy itself is the teams module's `GetCollectiveOwnerAccessUseCase`; `SkillAuthorizationService` (the shared `ResourceAccessService` of `src/domain/ownership/`) supplies the skill permissions and maps the result to errors: a readable skill the user may not manage yields 403, an unreadable one 404. Creating for a team or the org checks the same right before anything is written.
- MCP integrations attach to personal, team and org skills, never to workspace skills.

## API

Create and list are owner-discriminated while retaining one behavioral contract:

- `ownerType=personal` has no owner ID and resolves the authenticated user. Its list also contains the team and org skills the user can read.
- `ownerType=team` (create only) requires `teamId`; `ownerType=org` (create only) uses the caller's organization.
- `ownerType=workspace` requires `workspaceId`.
- Invalid combinations are rejected by DTO validation.
- Omitted search and pagination return the complete owner scope with deterministic name ordering; either scope uses the same paginated path when search or pagination is supplied.
- Creation honors `isActive` for every owner type (for team and org skills as their global state) and defaults it to `true` when omitted.
- `GET /skills/marketplace/:identifier` answers per user whether the caller already installed a marketplace entry (`FindInstalledMarketplaceSkillUseCase` over `SkillRepository.findPersonalByMarketplaceIdentifier`). It returns the oldest matching personal skill's ID or `null`; the chat install card uses it to link to the existing skill instead of creating a numbered duplicate.

| Method          | Path                                                | Description                                         |
| --------------- | --------------------------------------------------- | --------------------------------------------------- |
| POST            | `/skills`                                           | Create for the user, a workspace, a team or the org |
| POST            | `/skills/improve-text`                              | Rewrite a draft's trigger or instructions           |
| POST            | `/skills/install-from-marketplace`                  | Install a Marketplace skill for any create owner    |
| GET             | `/skills`                                           | Paginated list; `personal` adds readable team/org   |
| GET             | `/skills/marketplace/:identifier`                   | Caller's skill installed from a marketplace entry   |
| GET             | `/skills/:id`                                       | Read a skill using persisted-owner authorization    |
| PUT             | `/skills/:id`                                       | Update a skill, including its remote environment    |
| DELETE          | `/skills/:id`                                       | Delete a skill                                      |
| PATCH           | `/skills/:id/owner`                                 | Move between the caller, a team and the org         |
| GET             | `/skills/:id/owner-change-preview`                  | Count the links a move would remove                 |
| PATCH           | `/skills/:id/activation`                            | Idempotently set `{ isActive }`                     |
| PATCH           | `/skills/:id/pin`                                   | Idempotently set `{ isPinned }`                     |
| GET             | `/skills/:id/sources`                               | List sources                                        |
| POST            | `/skills/:id/sources/file`                          | Add a file source                                   |
| POST            | `/skills/:id/uploads`                               | Reserve a direct upload session for a source file   |
| POST            | `/skills/:id/uploads/:uploadId/complete`            | Turn a transferred upload into skill sources        |
| DELETE          | `/skills/:id/sources/:sourceId`                     | Remove a source                                     |
| GET             | `/skills/:skillId/knowledge-bases`                  | List assigned knowledge bases with state            |
| POST            | `/skills/:skillId/knowledge-bases/:knowledgeBaseId` | Assign a knowledge base                             |
| DELETE          | `/skills/:skillId/knowledge-bases/:knowledgeBaseId` | Unassign a knowledge base                           |
| GET/POST/DELETE | `/skills/:skillId/mcp-integrations/...`             | MCP integrations of personal, team and org skills   |

`POST /skills/install-from-marketplace` takes the same optional owner fields as create (`ownerType`, `workspaceId`, `teamId`; omitted means personal) and requires `INSTALL_MARKETPLACE_SKILLS`. Installing for yourself needs nothing else, not `MANAGE_SKILLS`, so an admin can let a role create skills without installing them, and the other way round. Installing for a workspace, a team or the org additionally takes the right to create skills for that owner (`SkillAuthorizationService.requireCreate`), checked by `CreateSkillWithUniqueNameUseCase` before anything is written; the name gets a number when the owner already has a skill of that name, and team and org installs start switched on for everyone. Pre-installed Marketplace skills provisioned for new users are personal and not gated by it.

`POST /skills/improve-text` (`ImproveSkillTextUseCase`) rewrites a draft's trigger or instructions using the other text and the name as context; nothing is persisted. It requires `manage_skills`, except when the request carries the `workspaceId` of the workspace whose skill editor sent it: then it requires `manage_workspace` in that workspace (non-members get 404), whatever the org role. The check runs before any model is resolved or called. The optional `language` (`en` or `de`) carries the current UI language as the fallback for unidentifiable draft text; recognizable author languages are preserved, and older clients default to English. `SkillTextModelResolver` picks the organization default model when the caller may use it, else an eligible user default, team default, or deterministic alphabetical fallback, and never an anonymous-only one (anonymized placeholders would end up in the skill); when every permitted model is anonymous-only it fails with `SKILL_TEXT_IMPROVEMENT_UNAVAILABLE` (422), and when nothing is permitted at all the models module's `NO_DEFAULT_MODEL_FOUND` passes through unchanged. Like send-message, the route has no subscription gate, so a free model works without a subscription or trial credits; when the organization gates chat behind the KI-Schulung certificate, it requires a valid completion (`@RequireAcademyCertificate()` on this handler only, so skill CRUD stays open to blocked members). The call is a paid model call: fair-use goes through the quotas module's `CheckFairUseUseCase`, and the call is billed as `chat` to the user: admitted through `AdmitPaidCallUseCase`, then the tokens used are recorded through `RecordPaidCallUseCase` before the reply is handed out. A reply cut off at the token limit is billed, then refused with `INFERENCE_FAILED`. Model eligibility and fallback selection reuse the Models module's default resolver without a second effective-grant lookup. An answer that is empty after stripping surrounding quotes fails with `SKILL_TEXT_IMPROVEMENT_FAILED` (502) instead of clearing the field.

The former bodyless toggle routes and nested `/workspaces/:id/context/skills` lifecycle/source routes do not exist. Workspace run-context and instruction endpoints remain under `/workspaces/:id/context`.

## State semantics

Activation is represented by `skill_activations`; pinning is stored on the same row. Personal skill state is per owner. Workspace skill state is workspace-wide. Team and org skill state is global and stored on the skill itself (`skills.isActive`, `skills.isPinned`, only authoritative for those owners): switching it applies to everyone with access. New skills of any owner start active unless `isActive: false` is given. Pinning requires active state. Deactivation deletes the activation row (or clears the column) and therefore clears pinning. Activation and pin setters are idempotent.

## Remote environment

A skill can name the remote environment it works with (`skills.required_environment_id`, FK to `environments`, `ON DELETE SET NULL`, so deleting the environment clears it and keeps the skill). `PUT /skills/:id` takes it as `requiredEnvironmentId`: omitted keeps it, `null` removes it, and a newly chosen one must be an environment the editing user may use now (`SKILL_ENVIRONMENT_NOT_ACCESSIBLE`, 400; offline is fine). Re-sending an unchanged one isn't checked, so a user who may not use a colleague's choice can still edit the rest. `SkillEnvironmentService` checks this and reads the environments module's exported `GetEnvironmentAvailabilityUseCase` and `CanAudienceUseEnvironmentUseCase`.

On activation, `ActivateSkillOnThreadUseCase` appends a `<skill_remote_environment>` note to the instructions when the chat doesn't use the skill's environment: with the environment's catalog key (name plus 8-character id prefix, as `request_environment` offers it) and the request to call `request_environment`, so confirmation always goes through that tool's card; or why it can't be requested (the user may not use it, without naming it; it is offline; the chat already uses a different one). Nothing is appended while remote environments are off for the organization or the chat already uses the environment. The note reaches the model through the `activate_skill` result and through the skill instructions of a user-picked skill alike.

## Notifications

`SkillMadeAvailableNotifier` tells users in their inbox (through the notifications module's `NotifyUsersUseCase`, one insert per event) that a skill was made available to them: when `CreateSkillUseCase` or `InstallSkillFromMarketplaceUseCase` creates a team or org skill, and when `ChangeSkillOwnerUseCase` moves a skill to a team or the org. The recipients are the new audience (the team's members or every org member) minus those who could already use it (the previous owner's audience) and minus the caller, so moving an org skill to a team notifies nobody. Personal and workspace skills notify nobody, also from the marketplace or a template. The German text names the team or "Ihre Organisation"; the skill name goes into the subheadline and the body. Sending is best effort and happens after the commit: `CreateSkillUseCase` and `ChangeSkillOwnerUseCase` keep `@Transactional()` on the step that persists, so a failed insert is logged and never rolls back the skill. After a move, `ChangeSkillOwnerUseCase` also deletes, best effort and after the commit, the skill's notifications of every org user outside the new owner's audience (`DeleteSkillNotificationsUseCase`, the same `FindUserIdsOutsideAudienceUseCase` list the thread cleanup uses). Deleting a skill deletes its notifications by cascade.

## Relations and sources

Knowledge-base assignment derives both owners from persistence and resolves read access before attachment. Personal skills reference accessible personal knowledge bases; workspace skills reference workspace knowledge bases from the same workspace; team skills reference knowledge bases of the same team and org skills knowledge bases of the organization (same owner only, never a wider or narrower one). Duplicate assignment and absent unassignment use the same documented relation errors for either skill owner. Listing resolves authorization and activation state for knowledge bases of every owner in bulk, omitting references deleted during resolution.

File source creation authorizes the skill before external processing starts, enforces the source cap, and compensates pre-created sources if attachment fails. Relation updates use the original aggregate snapshot so persistence can apply deltas safely.

Deleting a user cascades their personal skills and `skill_sources` rows, but sources have no owner FK. `SkillsUserDeletionRequestedListener` therefore resolves the sources of the user's personal skills (`SkillRepository.findSourceIdsByOwnerUserId`) before the row delete and defers the sources module's `DeleteUnreferencedSourcesUseCase`, which releases their indexes and retained originals once the delete has succeeded. Workspace skills belong to the workspace, which outlives a deleted member; workspace deletion, explicit or because the last member's account was deleted, keeps its own path: `SkillsWorkspaceDeletionRequestedListener` through `DeleteSourcesUseCase`.

## Runtime orchestration

`FindActiveSkillsUseCase` returns the user's own active personal skills plus the active team and org skills they can read, in a deterministic order (`createdAt`, `id`) for the latter. Run assembly advertises them under the `team__` and `org__` slug prefixes, and `FindActiveCollectiveSkillByNameUseCase` resolves those slugs back through the same ordered set, so a collision resolves to the advertised skill. Only active team and org skills can be activated on a thread.

**Owner changes.** `ChangeSkillOwnerUseCase` (`PATCH /skills/:id/owner`, `ownerType` personal/team/org) moves a skill between the caller, a team and the organization; workspace skills cannot move (`SKILL_OWNER_CHANGE_NOT_ALLOWED`, only after access is checked, so inaccessible ids stay 404). It locks the skill row for the whole move (`findById(id, { lock: true })`, so a concurrent move or link change cannot interleave with authorization and the write), needs the right to manage both the current owner and the new one, enforces the new owner's name uniqueness, and keeps id, content, sources and MCP integrations. `SkillOwnerChangeService` loads the facts and `planOwnerChange` plans the move: a skill becoming team- or org-owned takes over the mover's activation and pin as its global state, a skill becoming personal gives the mover exactly the former global state (including switched off) and drops every other user's per-user row, a skill becoming collective drops the mover's per-user row, only knowledge-base links of the same owner survive, and the remote environment stays only when every user of the new owner may use it by its assignments (the organization: assigned to it as a whole; a team: assigned to it or the organization; the mover: assigned to the organization or one of their teams), whatever the feature flag says; thread assignments that came through a removed link are removed for every user. When the previous owner was a team or the organization, every org user outside the new owner's audience (`FindUserIdsOutsideAudienceUseCase`) loses the skill-originated thread sources and knowledge-base assignments of their threads. `PreviewSkillOwnerChangeUseCase` returns only the number of links a move would remove, for the UI warning. `UnlinkKnowledgeBaseFromOtherOwnersUseCase` is exported for knowledge-base owner changes; it also removes the knowledge base from threads that got it through an unlinked skill.

When a team is deleted its skills cascade with it; `SkillsTeamDeletionRequestedListener` defers deletion of their sources (and in-flight processing), which the join table does not cascade, through `SkillSourceCleanupService`, shared with the workspace-deletion listener.

`GetWorkspaceSkillsUseCase`, `ActivateWorkspaceSkillByNameUseCase`, `GetWorkspaceAiContextUseCase`, and `BuildWorkspaceRunContextUseCase` remain. Workspace skills are activation candidates; trusted activation derives workspace scope from the persisted thread. `FindActivatableSkillUseCase` loads the skill once and resolves personal, workspace, team or org activation access (team and org skills must be switched on for everyone), while `ActivateSkillOnThreadUseCase` attaches sources, knowledge bases, and MCP integrations; it is exported for runs and the activate-skill tool. `FindOneSkillUseCase` is exported so cross-module consumers such as citation retrieval can reauthorize a persisted skill reference before exposing its resources. `HasPersonalSkillUseCase` (one `EXISTS` query over `SkillRepository.existsPersonalByOwner`) is exported for the onboarding stage: whether the authenticated user owns at least one personal skill; shared, workspace, team and org skills do not count.

## Main structure

- `domain/`: `PersonalSkill`, `WorkspaceSkill`, `TeamSkill`, `OrgSkill` (the latter two extend `AbstractCollectiveSkill`, which carries the global state), shared `AbstractSkill`, and the `Skill` / `CollectiveSkill` unions.
- `application/models/skill-owner.model.ts`: discriminated owner scope.
- `application/services/skill-authorization.service.ts`: owner-aware read/write/create/execution policy; delegates team and org skills to `collective-skill-access.service.ts`.
- `application/use-cases/`: unified CRUD, state, knowledge-base, and source operations plus runtime orchestration.
- `infrastructure/persistence/local/`: TypeORM repository, state helpers, records, and mappers.
- `presenters/http/`: canonical `/skills` controllers, owner/state DTOs, and response mapper.
