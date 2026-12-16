import { randomUUID, type UUID } from 'crypto';
import type { RecordingSummaryRepository } from 'src/domain/recordings/application/ports/recording-summary.repository.port';
import { RecordingSummaryNotFoundError } from 'src/domain/recordings/application/recordings.errors';
import type { RecordingSpeakersService } from 'src/domain/recordings/application/services/recording-speakers.service';
import type { FindCitedRecordingUseCase } from 'src/domain/recordings/application/use-cases/find-cited-recording/find-cited-recording.use-case';
import { RecordingSummaryStatus } from 'src/domain/recordings/domain/recording-summary-status.enum';
import { recordingSummary } from 'src/domain/recordings/testing/recording-summary.fixtures';
import { FindCitedRecordingContentQuery } from './find-cited-recording-content.query';
import { FindCitedRecordingContentUseCase } from './find-cited-recording-content.use-case';

describe(FindCitedRecordingContentUseCase.name, () => {
  const recording = {
    id: randomUUID(),
    name: 'Gemeinderat März',
    uploadedAt: new Date('2026-03-02T09:30:00Z'),
  };
  const builtInMinutes = recordingSummary({
    recordingId: recording.id,
    status: RecordingSummaryStatus.READY,
    content: '## Beschlüsse\n\nDer Haushalt ist beschlossen.',
  });
  // Its template was deleted after the minutes were requested.
  const councilMinutes = recordingSummary({
    recordingId: recording.id,
    template: {
      templateId: null,
      name: 'Ratsprotokoll',
      instructions: 'Gliedere nach Tagesordnungspunkten.',
    },
    createdWithRecording: false,
    status: RecordingSummaryStatus.READY,
    content: '## TOP 1\n\nDer Haushalt ist beschlossen.',
  });

  function setup() {
    const summaries = {
      findOfRecording: (recordingId: UUID, summaryId: UUID) =>
        Promise.resolve(
          [builtInMinutes, councilMinutes].find(
            (summary) =>
              summary.recordingId === recordingId && summary.id === summaryId,
          ) ?? null,
        ),
    } as unknown as RecordingSummaryRepository;
    return new FindCitedRecordingContentUseCase(
      {
        execute: () => Promise.resolve(recording),
      } as unknown as FindCitedRecordingUseCase,
      {
        namedSpeakersOf: () => Promise.resolve([]),
      } as unknown as RecordingSpeakersService,
      summaries,
    );
  }

  function citing(summaryId: UUID | null) {
    return new FindCitedRecordingContentQuery(
      recording.id,
      null,
      'Der Haushalt ist beschlossen.',
      { kind: 'summary', summaryId },
    );
  }

  it('names the template of the cited minutes as it was named when they were requested, the built-in one by its name', async () => {
    const useCase = setup();

    await expect(
      useCase.execute(citing(councilMinutes.id)),
    ).resolves.toMatchObject({
      recording,
      summary: { builtInTemplate: false, templateName: 'Ratsprotokoll' },
    });
    await expect(
      useCase.execute(citing(builtInMinutes.id)),
    ).resolves.toMatchObject({
      summary: { builtInTemplate: true, templateName: 'Standard minutes' },
    });
  });

  it('does not find a summary chunk whose minutes were deleted since it was cited', async () => {
    const useCase = setup();

    await expect(useCase.execute(citing(randomUUID()))).rejects.toThrow(
      RecordingSummaryNotFoundError,
    );
    await expect(useCase.execute(citing(null))).rejects.toThrow(
      RecordingSummaryNotFoundError,
    );
  });
});
