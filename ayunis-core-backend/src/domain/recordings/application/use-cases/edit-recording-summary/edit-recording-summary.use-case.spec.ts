jest.mock('@nestjs-cls/transactional', () => ({
  Transactional:
    () =>
    (_target: unknown, _propertyName: string, descriptor: PropertyDescriptor) =>
      descriptor,
}));

import { randomUUID } from 'crypto';
import { UnauthorizedAccessError } from 'src/common/errors/unauthorized-access.error';
import {
  RecordingSummaryNotEditableError,
  RecordingSummaryNotFoundError,
} from 'src/domain/recordings/application/recordings.errors';
import { recordingSummary } from 'src/domain/recordings/testing/recording-summary.fixtures';
import { TeamRecording } from 'src/domain/recordings/domain/team-recording.entity';
import { EditRecordingSummaryCommand } from './edit-recording-summary.command';
import { EditRecordingSummaryUseCase } from './edit-recording-summary.use-case';

describe(EditRecordingSummaryUseCase.name, () => {
  const sourceId = randomUUID();
  const recording = new TeamRecording({
    name: 'Bauausschuss',
    orgId: randomUUID(),
    teamId: randomUUID(),
    createdByUserId: randomUUID(),
  });
  const summary = recordingSummary({ recordingId: recording.id });
  const command = new EditRecordingSummaryCommand(
    recording.id,
    summary.id,
    '## Beschlüsse\n\nDer Radweg wird gebaut.',
  );

  function setup({
    readOnly = false,
    exists = true,
    ready = true,
    indexed = true,
  } = {}) {
    const summaries = {
      findOfRecording: jest.fn().mockResolvedValue(exists ? summary : null),
      replaceContent: jest.fn().mockResolvedValue(ready),
    };
    const replaceTranscriptSummary = {
      execute: jest.fn().mockResolvedValue(indexed),
    };
    const useCase = new EditRecordingSummaryUseCase(
      {
        findById: () => Promise.resolve(recording),
        findAudio: () =>
          Promise.resolve(new Map([[recording.id, { sourceId }]])),
      } as never,
      summaries as never,
      {
        requireWrite: readOnly
          ? () => Promise.reject(new UnauthorizedAccessError())
          : () => Promise.resolve(),
      } as never,
      replaceTranscriptSummary as never,
    );
    return { useCase, summaries, replaceTranscriptSummary };
  }

  it('stores the edited minutes and replaces their search index under the audio', async () => {
    const { useCase, summaries, replaceTranscriptSummary } = setup();

    await expect(useCase.execute(command)).resolves.toBe(command.content);

    expect(summaries.replaceContent).toHaveBeenCalledWith(
      summary.id,
      command.content,
    );
    expect(replaceTranscriptSummary.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceId,
        orgId: recording.orgId,
        summaryId: summary.id,
        summary: command.content,
      }),
    );
  });

  it('changes nothing for minutes the recording does not have', async () => {
    const { useCase, summaries, replaceTranscriptSummary } = setup({
      exists: false,
    });

    await expect(useCase.execute(command)).rejects.toThrow(
      RecordingSummaryNotFoundError,
    );
    expect(summaries.replaceContent).not.toHaveBeenCalled();
    expect(replaceTranscriptSummary.execute).not.toHaveBeenCalled();
  });

  it('refuses a user who may only read the recording, before changing anything', async () => {
    const { useCase, summaries, replaceTranscriptSummary } = setup({
      readOnly: true,
    });

    await expect(useCase.execute(command)).rejects.toThrow(
      UnauthorizedAccessError,
    );
    expect(summaries.replaceContent).not.toHaveBeenCalled();
    expect(replaceTranscriptSummary.execute).not.toHaveBeenCalled();
  });

  it('refuses a summary that is not generated, without touching the index', async () => {
    const { useCase, replaceTranscriptSummary } = setup({ ready: false });

    await expect(useCase.execute(command)).rejects.toThrow(
      RecordingSummaryNotEditableError,
    );
    expect(replaceTranscriptSummary.execute).not.toHaveBeenCalled();
  });

  it('fails, so the transaction rolls the text back, when the transcript can no longer be indexed', async () => {
    const { useCase } = setup({ indexed: false });

    await expect(useCase.execute(command)).rejects.toThrow(
      RecordingSummaryNotEditableError,
    );
  });
});
