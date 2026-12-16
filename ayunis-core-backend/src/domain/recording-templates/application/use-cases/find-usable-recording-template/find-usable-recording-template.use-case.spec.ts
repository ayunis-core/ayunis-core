import { randomUUID } from 'crypto';
import type { RecordingTemplateRepository } from 'src/domain/recording-templates/application/ports/recording-template.repository.port';
import {
  RecordingTemplateNotFoundError,
  RecordingTemplateNotUsableError,
} from 'src/domain/recording-templates/application/recording-templates.errors';
import type { RecordingTemplateAccessService } from 'src/domain/recording-templates/application/services/recording-template-access.service';
import {
  BUILT_IN_RECORDING_TEMPLATE,
  BUILT_IN_RECORDING_TEMPLATE_ID,
} from 'src/domain/recording-templates/domain/built-in-recording-template';
import type { RecordingTemplate } from 'src/domain/recording-templates/domain/recording-template';
import { TeamRecordingTemplate } from 'src/domain/recording-templates/domain/team-recording-template.entity';
import { WorkspaceRecordingTemplate } from 'src/domain/recording-templates/domain/workspace-recording-template.entity';
import { FindUsableRecordingTemplateQuery } from './find-usable-recording-template.query';
import { FindUsableRecordingTemplateUseCase } from './find-usable-recording-template.use-case';

describe(FindUsableRecordingTemplateUseCase.name, () => {
  const orgId = randomUUID();
  const budgetWorkspaceId = randomUUID();
  const budgetTemplate = new WorkspaceRecordingTemplate({
    orgId,
    workspaceId: budgetWorkspaceId,
    name: 'Haushaltsrunde',
    instructions: 'Nur Beschlüsse mit Beträgen.',
  });
  const councilTemplate = new TeamRecordingTemplate({
    orgId,
    teamId: randomUUID(),
    name: 'Ratsprotokoll',
    instructions: 'Gliedere nach Tagesordnungspunkten.',
  });

  function setup(options: { readable?: boolean } = {}) {
    const stored = new Map<string, RecordingTemplate>(
      [budgetTemplate, councilTemplate].map((template) => [
        template.id,
        template,
      ]),
    );
    return new FindUsableRecordingTemplateUseCase(
      {
        findById: (id: string) => Promise.resolve(stored.get(id) ?? null),
      } as unknown as RecordingTemplateRepository,
      {
        requireRead: (template: RecordingTemplate) =>
          options.readable === false
            ? Promise.reject(new RecordingTemplateNotFoundError(template.id))
            : Promise.resolve(),
      } as unknown as RecordingTemplateAccessService,
    );
  }

  it('offers the built-in template for every meeting', async () => {
    await expect(
      setup().execute(
        new FindUsableRecordingTemplateQuery(
          BUILT_IN_RECORDING_TEMPLATE_ID,
          null,
        ),
      ),
    ).resolves.toBe(BUILT_IN_RECORDING_TEMPLATE);
  });

  it('refuses a template the user cannot read as not found', async () => {
    await expect(
      setup({ readable: false }).execute(
        new FindUsableRecordingTemplateQuery(councilTemplate.id, null),
      ),
    ).rejects.toBeInstanceOf(RecordingTemplateNotFoundError);
    await expect(
      setup().execute(new FindUsableRecordingTemplateQuery(randomUUID(), null)),
    ).rejects.toBeInstanceOf(RecordingTemplateNotFoundError);
  });

  it('offers a readable team template for meetings of any owner, workspaces included', async () => {
    for (const recordingWorkspaceId of [null, budgetWorkspaceId]) {
      await expect(
        setup().execute(
          new FindUsableRecordingTemplateQuery(
            councilTemplate.id,
            recordingWorkspaceId,
          ),
        ),
      ).resolves.toBe(councilTemplate);
    }
  });

  it('offers a workspace template only for meetings of that workspace', async () => {
    await expect(
      setup().execute(
        new FindUsableRecordingTemplateQuery(
          budgetTemplate.id,
          budgetWorkspaceId,
        ),
      ),
    ).resolves.toBe(budgetTemplate);
    for (const recordingWorkspaceId of [null, randomUUID()]) {
      await expect(
        setup().execute(
          new FindUsableRecordingTemplateQuery(
            budgetTemplate.id,
            recordingWorkspaceId,
          ),
        ),
      ).rejects.toBeInstanceOf(RecordingTemplateNotUsableError);
    }
  });
});
