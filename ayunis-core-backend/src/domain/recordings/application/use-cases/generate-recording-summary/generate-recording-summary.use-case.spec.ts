jest.mock('@nestjs-cls/transactional', () => ({
  Transactional:
    () =>
    (_target: unknown, _propertyName: string, descriptor: PropertyDescriptor) =>
      descriptor,
}));

import { randomUUID, type UUID } from 'crypto';
import type { RecordingAudio } from 'src/domain/recordings/application/models/recording-audio.model';
import type { RecordingRepository } from 'src/domain/recordings/application/ports/recording.repository.port';
import type { RecordingSpeakerNameRepository } from 'src/domain/recordings/application/ports/recording-speaker-name.repository.port';
import type {
  GeneratedRecordingSummary,
  RecordingSummaryRepository,
} from 'src/domain/recordings/application/ports/recording-summary.repository.port';
import type { RecordingSummaryWriter } from 'src/domain/recordings/application/services/recording-summary-writer.service';
import { recordingSummary } from 'src/domain/recordings/testing/recording-summary.fixtures';
import { RecordingSummaryStatus } from 'src/domain/recordings/domain/recording-summary-status.enum';
import { TeamRecording } from 'src/domain/recordings/domain/team-recording.entity';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';
import type { IndexTranscriptSummaryCommand } from 'src/domain/sources/application/use-cases/index-transcript-summary/index-transcript-summary.command';
import type { IndexTranscriptSummaryUseCase } from 'src/domain/sources/application/use-cases/index-transcript-summary/index-transcript-summary.use-case';
import { GenerateRecordingSummaryCommand } from './generate-recording-summary.command';
import { RecordingSummaryFailure } from 'src/domain/recordings/domain/recording-summary-failure.enum';
import { GenerateRecordingSummaryUseCase } from './generate-recording-summary.use-case';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';

describe(GenerateRecordingSummaryUseCase.name, () => {
  const orgId = randomUUID();
  const uploaderId = randomUUID();
  const runId = randomUUID();
  const summaryId = randomUUID();
  const run = { summaryId, runId };
  const recording = new TeamRecording({
    name: 'Bauausschuss',
    orgId,
    teamId: randomUUID(),
    createdByUserId: uploaderId,
  });
  const audio: RecordingAudio = {
    sourceId: randomUUID(),
    fileName: 'bauausschuss.mp3',
    storageKey: null,
    sourceStatus: SourceStatus.READY,
    failureCode: null,
  };
  const generated: GeneratedRecordingSummary = {
    content: '## Thema\n\nHaushalt 2027',
    title: 'Haushalt 2027',
    modelId: randomUUID(),
    modelName: 'Mistral Large (Mistral)',
    generatedAt: new Date(),
  };
  // As copied when the minutes were added; the template itself may have
  // changed or been deleted since.
  const councilTemplate = {
    templateId: null,
    name: 'Ratsprotokoll',
    instructions: 'Gliedere nach Tagesordnungspunkten.',
  };
  const suggestedSpeakers = [
    {
      number: 1,
      label: 'speaker_0',
      name: 'Anna Weber',
      suggested: true as const,
    },
  ];

  function setup(
    options: {
      storedContent?: string;
      claimed?: boolean;
      contentSaved?: boolean;
      audioGone?: boolean;
      userDeleted?: boolean;
      added?: boolean;
      deletedBeforeIndexing?: boolean;
    } = {},
  ) {
    const summary = recordingSummary({
      id: summaryId,
      recordingId: recording.id,
      runId,
      status: RecordingSummaryStatus.RUNNING,
      createdWithRecording: !options.added,
      template: options.added ? councilTemplate : null,
      triggeredByUserId: options.userDeleted ? null : uploaderId,
      content: options.storedContent,
    });
    const summaries = {
      claim: jest
        .fn()
        .mockResolvedValue(options.claimed === false ? null : summary),
      saveContent: jest.fn().mockResolvedValue(options.contentSaved ?? true),
      markReady: jest.fn().mockResolvedValue(true),
      markFailed: jest.fn().mockResolvedValue(true),
      findOfRecording: jest
        .fn()
        .mockResolvedValue(options.deletedBeforeIndexing ? null : summary),
    };
    const recordings = {
      findById: jest.fn().mockResolvedValue(recording),
      replacePendingName: jest.fn().mockResolvedValue(true),
      findAudio: jest
        .fn()
        .mockResolvedValue(
          new Map<UUID, RecordingAudio>(
            options.audioGone ? [] : [[recording.id, audio]],
          ),
        ),
    };
    const writer = {
      write: jest
        .fn()
        .mockResolvedValue({ summary: generated, suggestedSpeakers }),
    };
    const suggestions = new Map<string, string>();
    const speakerNames = {
      suggestNames: (_recordingId: UUID, names: Map<string, string>) => {
        names.forEach((name, label) => suggestions.set(label, name));
        return Promise.resolve();
      },
    };
    const indexed: IndexTranscriptSummaryCommand[] = [];
    const index = {
      execute: (command: IndexTranscriptSummaryCommand) => {
        indexed.push(command);
        return Promise.resolve(true);
      },
    };
    const useCase = new GenerateRecordingSummaryUseCase(
      recordings as unknown as RecordingRepository,
      summaries as unknown as RecordingSummaryRepository,
      speakerNames as unknown as RecordingSpeakerNameRepository,
      writer as unknown as RecordingSummaryWriter,
      index as unknown as IndexTranscriptSummaryUseCase,
    );
    return { useCase, summaries, recordings, writer, indexed, suggestions };
  }

  const command = new GenerateRecordingSummaryCommand(runId, summaryId);

  it("bills the run to its user, stores the summary with its suggested speaker names, offers its title as the recording's name and indexes it with the transcript", async () => {
    const { useCase, summaries, recordings, writer, indexed, suggestions } =
      setup();

    await useCase.execute(command);

    expect(writer.write).toHaveBeenCalledWith(
      recording,
      audio.sourceId,
      Attribution.user(uploaderId),
      { suggestSpeakers: true, template: null },
    );
    expect(summaries.saveContent).toHaveBeenCalledWith(run, generated);
    expect(suggestions).toEqual(new Map([['speaker_0', 'Anna Weber']]));
    expect(recordings.replacePendingName).toHaveBeenCalledWith(
      recording.id,
      'Haushalt 2027',
    );
    expect(indexed).toEqual([
      {
        sourceId: audio.sourceId,
        orgId,
        summaryId,
        summary: generated.content,
      },
    ]);
    expect(summaries.markReady).toHaveBeenCalledWith(run);
  });

  it('generates the summary of a run whose user was deleted, billed to the organization', async () => {
    const { useCase, writer, summaries } = setup({ userDeleted: true });

    await useCase.execute(command);

    expect(writer.write).toHaveBeenCalledWith(
      recording,
      audio.sourceId,
      Attribution.organization(),
      { suggestSpeakers: true, template: null },
    );
    expect(summaries.markReady).toHaveBeenCalledWith(run);
  });

  it('indexes a summary an earlier attempt stored without generating and billing it again, suggesting names again or naming the recording', async () => {
    const { useCase, writer, indexed, summaries, recordings, suggestions } =
      setup({
        storedContent: '## Thema\n\nFrüher erzeugt',
      });

    await useCase.execute(command);

    expect(writer.write).not.toHaveBeenCalled();
    expect(suggestions.size).toBe(0);
    expect(recordings.replacePendingName).not.toHaveBeenCalled();
    expect(indexed.map(({ summary }) => summary)).toEqual([
      '## Thema\n\nFrüher erzeugt',
    ]);
    expect(summaries.markReady).toHaveBeenCalled();
  });

  it('indexes nothing, suggests no names and names nothing when the run was superseded or its recording deleted while its summary was generated', async () => {
    const { useCase, indexed, summaries, recordings, suggestions } = setup({
      contentSaved: false,
    });

    await useCase.execute(command);

    expect(suggestions.size).toBe(0);
    expect(indexed).toEqual([]);
    expect(summaries.markReady).not.toHaveBeenCalled();
    expect(recordings.replacePendingName).not.toHaveBeenCalled();
  });

  it('writes added minutes from the template copied onto them, without suggesting speaker names or naming the recording', async () => {
    const { useCase, writer, summaries, recordings, suggestions, indexed } =
      setup({ added: true });

    await useCase.execute(command);

    expect(writer.write).toHaveBeenCalledWith(
      recording,
      audio.sourceId,
      Attribution.user(uploaderId),
      { suggestSpeakers: false, template: councilTemplate },
    );
    expect(summaries.saveContent).toHaveBeenCalledWith(run, generated);
    expect(suggestions.size).toBe(0);
    expect(recordings.replacePendingName).not.toHaveBeenCalled();
    expect(indexed.map(({ summaryId: id }) => id)).toEqual([summaryId]);
    expect(summaries.markReady).toHaveBeenCalledWith(run);
  });

  it('indexes nothing and completes nothing when the minutes were deleted after their text was stored', async () => {
    const { useCase, summaries, indexed } = setup({
      deletedBeforeIndexing: true,
    });

    await useCase.execute(command);

    expect(summaries.saveContent).toHaveBeenCalled();
    expect(indexed).toEqual([]);
    expect(summaries.markReady).not.toHaveBeenCalled();
    expect(summaries.markFailed).not.toHaveBeenCalled();
  });

  it('fails a claimed run whose audio is gone instead of leaving it running', async () => {
    const { useCase, summaries, writer } = setup({ audioGone: true });

    await useCase.execute(command);

    expect(writer.write).not.toHaveBeenCalled();
    expect(summaries.markFailed).toHaveBeenCalledWith(
      run,
      RecordingSummaryFailure.SUMMARY_FAILED,
    );
  });

  it('generates nothing for a run that is no longer current', async () => {
    const { useCase, writer, indexed } = setup({ claimed: false });

    await useCase.execute(command);

    expect(writer.write).not.toHaveBeenCalled();
    expect(indexed).toEqual([]);
  });
});
