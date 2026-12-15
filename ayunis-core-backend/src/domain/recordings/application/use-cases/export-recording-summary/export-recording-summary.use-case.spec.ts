import { randomUUID } from 'crypto';
import {
  RecordingNotFoundError,
  RecordingSummaryNotFoundError,
} from 'src/domain/recordings/application/recordings.errors';
import { recordingSummary } from 'src/domain/recordings/testing/recording-summary.fixtures';
import { RecordingSummaryStatus } from 'src/domain/recordings/domain/recording-summary-status.enum';
import { TeamRecording } from 'src/domain/recordings/domain/team-recording.entity';
import { ExportRecordingSummaryQuery } from './export-recording-summary.query';
import { ExportRecordingSummaryUseCase } from './export-recording-summary.use-case';

describe(ExportRecordingSummaryUseCase.name, () => {
  const recording = new TeamRecording({
    name: 'Bauausschuss',
    orgId: randomUUID(),
    teamId: randomUUID(),
    createdByUserId: randomUUID(),
  });
  const summaryId = randomUUID();

  function setup({
    readable = true,
    status = RecordingSummaryStatus.READY,
  } = {}) {
    const exportDocument = {
      execute: jest.fn().mockResolvedValue(Buffer.from('%PDF')),
    };
    const useCase = new ExportRecordingSummaryUseCase(
      { findById: () => Promise.resolve(recording) } as never,
      {
        findOfRecording: () =>
          Promise.resolve(
            recordingSummary({
              id: summaryId,
              recordingId: recording.id,
              status,
              triggeredByUserId: null,
              content: '## Beschlüsse\n\n{{speaker:1}} eröffnet.',
            }),
          ),
      } as never,
      {
        requireRead: readable
          ? () => Promise.resolve()
          : () => Promise.reject(new RecordingNotFoundError(recording.id)),
      } as never,
      {
        namedSpeakersOf: () =>
          Promise.resolve([{ number: 1, label: 'speaker_0', name: 'Weber' }]),
      } as never,
      exportDocument as never,
    );
    return { useCase, exportDocument };
  }

  it('renders the summary with its speakers named under the recording name for a reader', async () => {
    const { useCase, exportDocument } = setup();

    await expect(
      useCase.execute(
        new ExportRecordingSummaryQuery(recording.id, summaryId, 'pdf'),
      ),
    ).resolves.toMatchObject({
      name: 'Bauausschuss',
      mimeType: 'application/pdf',
    });
    expect(exportDocument.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        html: expect.stringContaining(
          '<h2>Beschlüsse</h2>\n<p>Weber eröffnet.</p>',
        ) as string,
        format: 'pdf',
      }),
    );
  });

  it('exports nothing for a user who cannot read the recording', async () => {
    const { useCase, exportDocument } = setup({ readable: false });

    await expect(
      useCase.execute(
        new ExportRecordingSummaryQuery(recording.id, summaryId, 'docx'),
      ),
    ).rejects.toThrow(RecordingNotFoundError);
    expect(exportDocument.execute).not.toHaveBeenCalled();
  });

  it('exports nothing while the summary is not generated', async () => {
    const { useCase } = setup({ status: RecordingSummaryStatus.RUNNING });

    await expect(
      useCase.execute(
        new ExportRecordingSummaryQuery(recording.id, summaryId, 'docx'),
      ),
    ).rejects.toThrow(RecordingSummaryNotFoundError);
  });
});
