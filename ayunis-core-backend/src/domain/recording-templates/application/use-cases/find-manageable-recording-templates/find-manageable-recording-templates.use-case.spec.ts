import { randomUUID } from 'crypto';
import {
  createMockContextService,
  TEST_ORG_ID,
  TEST_USER_ID,
} from 'src/common/context/testing/context.fixtures';
import { FeatureFlag } from 'src/config/feature-flag';
import type { RecordingTemplateRepository } from 'src/domain/recording-templates/application/ports/recording-template.repository.port';
import type { RecordingTemplateAccessService } from 'src/domain/recording-templates/application/services/recording-template-access.service';
import { OrgRecordingTemplate } from 'src/domain/recording-templates/domain/org-recording-template.entity';
import { PersonalRecordingTemplate } from 'src/domain/recording-templates/domain/personal-recording-template.entity';
import { TeamRecordingTemplate } from 'src/domain/recording-templates/domain/team-recording-template.entity';
import { createResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/testing/feature-flags.fixtures';
import type { HasPermissionUseCase } from 'src/iam/permissions/application/use-cases/has-permission/has-permission.use-case';
import type { CollectiveOwner } from 'src/iam/teams/application/models/collective-owner.model';
import type { ListReadableCollectiveOwnersUseCase } from 'src/iam/teams/application/use-cases/list-readable-collective-owners/list-readable-collective-owners.use-case';
import { FindManageableRecordingTemplatesUseCase } from './find-manageable-recording-templates.use-case';

describe(FindManageableRecordingTemplatesUseCase.name, () => {
  const councilTeamId = randomUUID();
  const budgetTeamId = randomUUID();
  const template = { orgId: TEST_ORG_ID, instructions: 'Nur Beschlüsse.' };
  const own = new PersonalRecordingTemplate({
    ...template,
    userId: TEST_USER_ID,
    name: 'Meine Notizen',
  });
  const council = new TeamRecordingTemplate({
    ...template,
    teamId: councilTeamId,
    name: 'Ratsprotokoll',
  });
  const budget = new TeamRecordingTemplate({
    ...template,
    teamId: budgetTeamId,
    name: 'Haushaltsrunde',
  });
  const org = new OrgRecordingTemplate({ ...template, name: 'Verwaltung' });

  function setup({
    recordingsEnabled = true,
    mayManageRecordings = true,
    manageable = [] as CollectiveOwner[],
    contextService = createMockContextService(),
  } = {}) {
    const canManage = (owner: CollectiveOwner) =>
      manageable.some((candidate) =>
        candidate.type === 'team' && owner.type === 'team'
          ? candidate.teamId === owner.teamId
          : candidate.type === owner.type,
      );
    return new FindManageableRecordingTemplatesUseCase(
      {
        findAllReadable: () => Promise.resolve([own, council, budget, org]),
      } as unknown as RecordingTemplateRepository,
      {
        canManageCollective: (owner: CollectiveOwner) =>
          Promise.resolve(canManage(owner)),
      } as unknown as RecordingTemplateAccessService,
      {
        execute: () =>
          Promise.resolve({
            orgId: TEST_ORG_ID,
            teamIds: [councilTeamId, budgetTeamId],
          }),
      } as unknown as ListReadableCollectiveOwnersUseCase,
      createResolveFeatureFlagsUseCase({
        [TEST_ORG_ID]: recordingsEnabled ? [FeatureFlag.Recordings] : [],
      }),
      {
        execute: () => Promise.resolve(mayManageRecordings),
      } as unknown as HasPermissionUseCase,
      contextService,
    );
  }

  it('offers the own templates and only the team and organization templates the user may manage', async () => {
    const templates = await setup({
      manageable: [{ type: 'team', teamId: councilTeamId }],
    }).execute();

    expect(templates).toEqual([own, council]);
  });

  it('offers the organization templates to a user who may manage them', async () => {
    const templates = await setup({
      manageable: [{ type: 'org', orgId: TEST_ORG_ID }],
    }).execute();

    expect(templates).toEqual([own, org]);
  });

  it('returns null without manage_recordings, as the template endpoints refuse the user', async () => {
    await expect(
      setup({ mayManageRecordings: false }).execute(),
    ).resolves.toBeNull();
  });

  it('returns null while meetings are off for the organization', async () => {
    await expect(
      setup({ recordingsEnabled: false }).execute(),
    ).resolves.toBeNull();
  });

  it('returns null without a user, as for an API key', async () => {
    const contextService = createMockContextService({
      orgId: TEST_ORG_ID,
      apiKeyId: randomUUID(),
    });

    await expect(setup({ contextService }).execute()).resolves.toBeNull();
  });
});
