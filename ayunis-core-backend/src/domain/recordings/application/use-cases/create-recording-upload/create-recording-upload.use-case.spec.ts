import { randomUUID, type UUID } from 'crypto';
import type { ConfigType } from '@nestjs/config';
import type transcriptionConfig from 'src/config/transcription.config';
import type { RecordingAudio } from 'src/domain/recordings/application/models/recording-audio.model';
import type { RecordingRepository } from 'src/domain/recordings/application/ports/recording.repository.port';
import { UnauthorizedAccessError } from 'src/common/errors/unauthorized-access.error';
import { RecordingAudioAlreadyUploadedError } from 'src/domain/recordings/application/recordings.errors';
import type { RecordingAccessService } from 'src/domain/recordings/application/services/recording-access.service';
import { RecordingSummaryTemplateService } from 'src/domain/recordings/application/services/recording-summary-template.service';
import { PersonalRecording } from 'src/domain/recordings/domain/personal-recording.entity';
import { WorkspaceRecording } from 'src/domain/recordings/domain/workspace-recording.entity';
import type { Recording } from 'src/domain/recordings/domain/recording';
import {
  RecordingTemplateNotFoundError,
  RecordingTemplateNotUsableError,
} from 'src/domain/recording-templates/application/recording-templates.errors';
import type { RecordingTemplateRepository } from 'src/domain/recording-templates/application/ports/recording-template.repository.port';
import type { RecordingTemplateAccessService } from 'src/domain/recording-templates/application/services/recording-template-access.service';
import { FindUsableRecordingTemplateUseCase } from 'src/domain/recording-templates/application/use-cases/find-usable-recording-template/find-usable-recording-template.use-case';
import { BUILT_IN_RECORDING_TEMPLATE_ID } from 'src/domain/recording-templates/domain/built-in-recording-template';
import type { RecordingTemplate } from 'src/domain/recording-templates/domain/recording-template';
import { TeamRecordingTemplate } from 'src/domain/recording-templates/domain/team-recording-template.entity';
import { WorkspaceRecordingTemplate } from 'src/domain/recording-templates/domain/workspace-recording-template.entity';
import type { CreateSourceUploadSessionCommand } from 'src/domain/sources/application/use-cases/create-source-upload-session/create-source-upload-session.command';
import type { CreateSourceUploadSessionUseCase } from 'src/domain/sources/application/use-cases/create-source-upload-session/create-source-upload-session.use-case';
import { CreateRecordingUploadCommand } from './create-recording-upload.command';
import { CreateRecordingUploadUseCase } from './create-recording-upload.use-case';

describe(CreateRecordingUploadUseCase.name, () => {
  const orgId = randomUUID();
  const userId = randomUUID();
  const recording = new PersonalRecording({
    name: 'Stadtratssitzung',
    orgId,
    userId,
    createdByUserId: userId,
  });
  const councilTemplate = new TeamRecordingTemplate({
    orgId,
    teamId: randomUUID(),
    name: 'Ratsprotokoll',
    instructions: 'Gliedere nach Tagesordnungspunkten.',
  });
  const budgetTemplate = new WorkspaceRecordingTemplate({
    orgId,
    workspaceId: randomUUID(),
    name: 'Haushaltsrunde',
    instructions: 'Nur Beschlüsse mit Beträgen.',
  });

  function setup(
    options: {
      audio?: boolean;
      readOnly?: boolean;
      recording?: Recording;
      readableTemplates?: RecordingTemplate[];
    } = {},
  ) {
    const target = options.recording ?? recording;
    const readable = options.readableTemplates ?? [budgetTemplate];
    const repository = {
      findById: jest.fn().mockResolvedValue(target),
      findAudio: jest
        .fn()
        .mockResolvedValue(
          new Map<UUID, RecordingAudio>(
            options.audio ? [[target.id, {} as RecordingAudio]] : [],
          ),
        ),
    };
    const access = {
      requireWrite: options.readOnly
        ? jest.fn().mockRejectedValue(new UnauthorizedAccessError())
        : jest.fn().mockResolvedValue(undefined),
    };
    const reserved: CreateSourceUploadSessionCommand[] = [];
    const createSession = {
      execute: (command: CreateSourceUploadSessionCommand) => {
        reserved.push(command);
        return Promise.resolve({ session: {}, partSizeBytes: 1 });
      },
    };
    const templates = new RecordingSummaryTemplateService(
      new FindUsableRecordingTemplateUseCase(
        {
          findById: (id: string) =>
            Promise.resolve(
              [councilTemplate, budgetTemplate].find(
                (template) => template.id === id,
              ) ?? null,
            ),
        } as unknown as RecordingTemplateRepository,
        {
          requireRead: (template: RecordingTemplate) =>
            readable.includes(template)
              ? Promise.resolve()
              : Promise.reject(new RecordingTemplateNotFoundError(template.id)),
        } as unknown as RecordingTemplateAccessService,
      ),
    );
    const useCase = new CreateRecordingUploadUseCase(
      repository as unknown as RecordingRepository,
      access as unknown as RecordingAccessService,
      createSession as unknown as CreateSourceUploadSessionUseCase,
      { maxUploadBytes: 1024 } as ConfigType<typeof transcriptionConfig>,
      templates,
    );
    return { useCase, reserved };
  }

  function uploadOf(target: Recording, templateId: UUID) {
    return new CreateRecordingUploadCommand({
      recordingId: target.id,
      fileName: 'sitzung.mp3',
      mimeType: 'audio/mpeg',
      fileSize: 512,
      templateId,
    });
  }
  const upload = uploadOf(recording, BUILT_IN_RECORDING_TEMPLATE_ID);

  it('reserves no upload for a user who may only read the recording', async () => {
    const { useCase, reserved } = setup({ readOnly: true });

    await expect(useCase.execute(upload)).rejects.toBeInstanceOf(
      UnauthorizedAccessError,
    );
    expect(reserved).toEqual([]);
  });

  it('reserves no second upload for a recording that has its audio', async () => {
    const { useCase, reserved } = setup({ audio: true });

    await expect(useCase.execute(upload)).rejects.toBeInstanceOf(
      RecordingAudioAlreadyUploadedError,
    );
    expect(reserved).toEqual([]);
  });

  it('refuses a template the uploader cannot read before reserving the upload', async () => {
    const { useCase, reserved } = setup();

    await expect(
      useCase.execute(uploadOf(recording, councilTemplate.id)),
    ).rejects.toBeInstanceOf(RecordingTemplateNotFoundError);
    expect(reserved).toEqual([]);
  });

  it("refuses a workspace's template for a recording outside that workspace before reserving the upload", async () => {
    const { useCase, reserved } = setup();

    await expect(
      useCase.execute(uploadOf(recording, budgetTemplate.id)),
    ).rejects.toBeInstanceOf(RecordingTemplateNotUsableError);
    expect(reserved).toEqual([]);
  });

  it("reserves an upload with a workspace's template for that workspace's recording", async () => {
    const budgetRecording = new WorkspaceRecording({
      name: 'Haushaltsrunde März',
      orgId,
      workspaceId: budgetTemplate.workspaceId,
      createdByUserId: userId,
    });
    const { useCase, reserved } = setup({
      recording: budgetRecording,
    });

    await useCase.execute(uploadOf(budgetRecording, budgetTemplate.id));

    expect(reserved).toHaveLength(1);
  });
});
