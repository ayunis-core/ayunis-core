Recording Templates
Minutes templates owned by a user, a workspace, a team or the organization, plus the read-only built-in template

A template ("Vorlage") is a name and instructions that tell the AI what a meeting's minutes contain and how they are written (sections, tone, length). It belongs to one organization (`orgId`) and exactly one owner. The module is separate from recordings; recordings are to use templates through this module's exported use cases (none are exported yet). Every route is behind `@RequireFeature(FeatureFlag.Recordings)` (404 when meetings are off for the user's organization); the data stays when the flag goes off. AYC-2584, part of AYC-1652.

**Ownership.** The domain subclasses `PersonalRecordingTemplate` (`userId`), `WorkspaceRecordingTemplate` (`workspaceId`), `TeamRecordingTemplate` (`teamId`) and `OrgRecordingTemplate` form the `RecordingTemplate` union. Persistence (`recording_templates`) uses the shared owner shape of `src/domain/ownership/`: `@SingleOwnerCheck('recording_templates')` and `whereCollectiveOwner` for team and org rows. `application/models/recording-template-owner.model.ts` builds the template for an owner (`recordingTemplateOwnedBy`). Templates never change owner.

**Built-in template.** `domain/built-in-recording-template.ts` holds it in code, not in the database, under the reserved id `00000000-0000-0000-0000-000000000000` (`BUILT_IN_RECORDING_TEMPLATE_ID`): the sections of the minutes every meeting got before templates existed (subject, participants, topics discussed, decisions, action items, open points), in English, the language the minutes are generated with. Everyone reads it; updating or deleting it is `RECORDING_TEMPLATE_BUILT_IN_READ_ONLY` (403). The frontend shows its name and instructions in the user's language, so a copy starts from that text.

**Access.** `RecordingTemplateAccessService` (the shared `ResourceAccessService`) decides from the persisted owner with the meeting permissions, after checking the organization:

- Personal: only the owner reads, and manages with `manage_recordings`.
- Team and org: members of the team or organization read; managing also takes `manage_recordings` plus `manage_team_recordings` as resolved for the user's team role, or `manage_org_recordings`.
- Workspace: the workspaces module's read and write access.

Unreadable templates are `RECORDING_TEMPLATE_NOT_FOUND` (404); readable but unmanageable team and org templates are forbidden (403). Creating for an owner uses `requireCreate`: an unmanageable team or organization is forbidden, an inaccessible workspace `WORKSPACE_NOT_FOUND`. Every managing route also requires `manage_recordings` (`@RequirePermission`), because workspace write access alone does not include it. Copying is creating: the frontend opens the create form with a readable template's name and instructions, for an owner the user manages.

**Use cases.** `CreateRecordingTemplateUseCase`, `ListRecordingTemplatesUseCase` (personal scope: the built-in template first, then the user's own templates and those of their teams and organization in one query; workspace scope: one workspace's templates after read access, without the built-in one), `FindRecordingTemplateUseCase` (the built-in template for the reserved id), `UpdateRecordingTemplateUseCase` (locks the row, so a template deleted meanwhile is not stored again) and `DeleteRecordingTemplateUseCase`. Lists are sorted by name.

**Deletion.** Rows go with their owner by FK cascade (user, team, workspace, organization); there are no deletion listeners. `local-recording-template.repository.integration.spec.ts` runs the real migration and proves the list queries (including the tenant condition on personal rows), the single-owner check and the cascades.

**HTTP.** `RecordingTemplatesController` at `/recording-templates`: `POST /` (`ownerType` `personal`, `workspace` with `workspaceId`, `team` with `teamId`, or `org`; `name` and `instructions` with the limits of skills: name 1–100 characters without leading, trailing or double spaces and control characters, instructions not empty; `manage_recordings`), `GET /?ownerType=personal|workspace[&workspaceId=]`, `GET /:id`, `PUT /:id` (`name`, `instructions`; `manage_recordings`) and `DELETE /:id` (`manage_recordings`). Responses carry `id`, `ownerType` (`builtIn`, `personal`, `workspace`, `team` or `org`), `workspaceId` or `teamId`, `name` and `instructions`.

**Wiring.** `RecordingTemplatesModule` imports `LocalRecordingTemplateRepositoryModule`, `ContextModule`, `PermissionsModule`, `TeamsApplicationModule`, `WorkspacesModule` and `FeatureFlagsModule`.
