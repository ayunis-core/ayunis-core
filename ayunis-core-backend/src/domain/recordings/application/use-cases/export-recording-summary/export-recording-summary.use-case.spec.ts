import { randomUUID } from 'crypto';
import {
  RecordingNotFoundError,
  RecordingSummaryNotFoundError,
} from 'src/domain/recordings/application/recordings.errors';
import { RecordingSummaryStatus } from 'src/domain/recordings/domain/recording-summary-status.enum';
import { RecordingSummary } from 'src/domain/recordings/domain/recording-summary.entity';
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
  const typography = { fontFamily: 'Arial', fontSizePt: 11 };

  function setup({
    readable = true,
    status = RecordingSummaryStatus.READY,
  } = {}) {
    const exportHtml = {
      execute: jest.fn().mockResolvedValue(Buffer.from('%PDF')),
    };
    const useCase = new ExportRecordingSummaryUseCase(
      { findById: () => Promise.resolve(recording) } as never,
      {
        findByRecordingId: () =>
          Promise.resolve(
            new RecordingSummary({
              recordingId: recording.id,
              runId: randomUUID(),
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
      { execute: () => Promise.resolve(typography) } as never,
      exportHtml as never,
    );
    return { useCase, exportHtml };
  }

  it('renders the summary with its speakers named under the recording name in the org typography for a reader', async () => {
    const { useCase, exportHtml } = setup();

    await expect(
      useCase.execute(new ExportRecordingSummaryQuery(recording.id, 'pdf')),
    ).resolves.toMatchObject({
      name: 'Bauausschuss',
      mimeType: 'application/pdf',
    });
    expect(exportHtml.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        html: expect.stringContaining(
          '<h2>Beschlüsse</h2>\n<p>Weber eröffnet.</p>',
        ) as string,
        format: 'pdf',
        typography,
      }),
    );
  });

  it('exports nothing for a user who cannot read the recording', async () => {
    const { useCase, exportHtml } = setup({ readable: false });

    await expect(
      useCase.execute(new ExportRecordingSummaryQuery(recording.id, 'docx')),
    ).rejects.toThrow(RecordingNotFoundError);
    expect(exportHtml.execute).not.toHaveBeenCalled();
  });

  it('exports nothing while the summary is not generated', async () => {
    const { useCase } = setup({ status: RecordingSummaryStatus.RUNNING });

    await expect(
      useCase.execute(new ExportRecordingSummaryQuery(recording.id, 'docx')),
    ).rejects.toThrow(RecordingSummaryNotFoundError);
  });
});
