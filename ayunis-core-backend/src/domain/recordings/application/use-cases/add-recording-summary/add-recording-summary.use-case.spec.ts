jest.mock('@nestjs-cls/transactional', () => ({
  Transactional:
    () =>
    (_target: unknown, _propertyName: string, descriptor: PropertyDescriptor) =>
      descriptor,
}));

import { randomUUID, type UUID } from 'crypto';
import type { ContextService } from 'src/common/context/services/context.service';
import { UnauthorizedAccessError } from 'src/common/errors/unauthorized-access.error';
import type { RecordingAudio } from 'src/domain/recordings/application/models/recording-audio.model';
import type { RecordingRepository } from 'src/domain/recordings/application/ports/recording.repository.port';
import type { RecordingSummaryJobData } from 'src/domain/recordings/application/ports/recording-summary-queue.port';
import type { RecordingSummaryRepository } from 'src/domain/recordings/application/ports/recording-summary.repository.port';
import {
  RecordingSummaryAlreadyExistsError,
  RecordingTranscriptNotReadyError,
} from 'src/domain/recordings/application/recordings.errors';
import type { RecordingAccessService } from 'src/domain/recordings/application/services/recording-access.service';
import { RecordingSummaryScheduler } from 'src/domain/recordings/application/services/recording-summary-scheduler.service';
import { TeamRecording } from 'src/domain/recordings/domain/team-recording.entity';
import { recordingSummary } from 'src/domain/recordings/testing/recording-summary.fixtures';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';
import { AddRecordingSummaryCommand } from './add-recording-summary.command';
import { AddRecordingSummaryUseCase } from './add-recording-summary.use-case';

describe(AddRecordingSummaryUseCase.name, () => {
  const orgId = randomUUID();
  const managerId = randomUUID();
  const recording = new TeamRecording({
    name: 'Bauausschuss',
    orgId,
    teamId: randomUUID(),
    createdByUserId: randomUUID(),
  });

  function setup(
    options: {
      sourceStatus?: SourceStatus | null;
      hasBuiltIn?: boolean;
      readOnly?: boolean;
    } = {},
  ) {
    const audio = new Map<UUID, RecordingAudio>();
    if (options.sourceStatus !== null) {
      audio.set(recording.id, {
        sourceId: randomUUID(),
        fileName: 'bauausschuss.mp3',
        storageKey: null,
        sourceStatus: options.sourceStatus ?? SourceStatus.READY,
        failureCode: null,
      });
    }
    const summaries = {
      createAdded: jest.fn(
        (recordingId: UUID, runId: UUID, triggeredByUserId: UUID) =>
          Promise.resolve(
            options.hasBuiltIn
              ? null
              : recordingSummary({
                  recordingId,
                  runId,
                  triggeredByUserId,
                  createdWithRecording: false,
                }),
          ),
      ),
      markFailed: jest.fn(),
    };
    const queued: RecordingSummaryJobData[] = [];
    const useCase = new AddRecordingSummaryUseCase(
      {
        findById: () => Promise.resolve(recording),
        findAudio: () => Promise.resolve(audio),
      } as unknown as RecordingRepository,
      summaries as unknown as RecordingSummaryRepository,
      {
        requireWrite: options.readOnly
          ? () => Promise.reject(new UnauthorizedAccessError())
          : () => Promise.resolve(),
      } as unknown as RecordingAccessService,
      new RecordingSummaryScheduler(
        {
          enqueue: (job: RecordingSummaryJobData) => {
            queued.push(job);
            return Promise.resolve();
          },
        },
        summaries as unknown as RecordingSummaryRepository,
      ),
      {
        get: (key: string) =>
          ({
            userId: managerId,
            orgId,
            role: 'manager',
            systemRole: 'user',
          })[key],
      } as unknown as ContextService,
    );
    return { useCase, summaries, queued };
  }

  const command = new AddRecordingSummaryCommand(recording.id);

  it('queues added built-in minutes billed to the manager who asked', async () => {
    const { useCase, queued } = setup();

    const added = await useCase.execute(command);

    expect(added).toMatchObject({
      recordingId: recording.id,
      createdWithRecording: false,
      triggeredByUserId: managerId,
    });
    expect(queued).toEqual([
      {
        summaryId: added.id,
        recordingId: recording.id,
        runId: added.runId,
        orgId,
        userId: managerId,
      },
    ]);
  });

  it('adds minutes to a transcript being re-indexed for a new model', async () => {
    const { useCase, queued } = setup({
      sourceStatus: SourceStatus.REINDEXING,
    });

    await useCase.execute(command);

    expect(queued).toHaveLength(1);
  });

  it.each([
    ['has no audio', null],
    ['is still transcribed', SourceStatus.PROCESSING],
    ['failed to be transcribed', SourceStatus.FAILED],
  ])('adds no minutes to a recording that %s', async (_state, sourceStatus) => {
    const { useCase, summaries, queued } = setup({ sourceStatus });

    await expect(useCase.execute(command)).rejects.toBeInstanceOf(
      RecordingTranscriptNotReadyError,
    );
    expect(summaries.createAdded).not.toHaveBeenCalled();
    expect(queued).toEqual([]);
  });

  it('refuses built-in minutes while the recording has them', async () => {
    const { useCase, queued } = setup({ hasBuiltIn: true });

    await expect(useCase.execute(command)).rejects.toBeInstanceOf(
      RecordingSummaryAlreadyExistsError,
    );
    expect(queued).toEqual([]);
  });

  it('adds nothing for a reader who may not manage the recording', async () => {
    const { useCase, summaries, queued } = setup({ readOnly: true });

    await expect(useCase.execute(command)).rejects.toBeInstanceOf(
      UnauthorizedAccessError,
    );
    expect(summaries.createAdded).not.toHaveBeenCalled();
    expect(queued).toEqual([]);
  });
});
