import { randomUUID, type UUID } from 'crypto';
import { RecordingNotFoundError } from 'src/domain/recordings/application/recordings.errors';
import { RecordingSummaryStatus } from 'src/domain/recordings/domain/recording-summary-status.enum';
import { RecordingSummary } from 'src/domain/recordings/domain/recording-summary.entity';
import { toTranscriptTurns } from 'src/domain/transcriptions/domain/transcript-turns';
import { GetRecordingChatContextQuery } from './get-recording-chat-context.query';
import { GetRecordingChatContextUseCase } from './get-recording-chat-context.use-case';

describe(GetRecordingChatContextUseCase.name, () => {
  const recordingId = randomUUID();
  const workspaceId = randomUUID();
  const uploadedAt = new Date('2026-12-01T09:00:00Z');
  const segments = [
    {
      speakerId: 'speaker_0',
      text: 'Ich eröffne die Sitzung.',
      start: 0,
      end: 2,
    },
    { speakerId: 'speaker_1', text: 'Danke.', start: 2.5, end: 3 },
    {
      speakerId: 'speaker_2',
      text: 'Mein Name ist Anna Weber.',
      start: 3.5,
      end: 5,
    },
  ];

  function summary(status: RecordingSummaryStatus) {
    return new RecordingSummary({
      recordingId,
      runId: randomUUID(),
      status,
      triggeredByUserId: null,
      content:
        status === RecordingSummaryStatus.READY
          ? '## Betreff\n\n{{speaker:1}} leitet, {{speaker:2}} protokolliert.'
          : null,
    });
  }

  function setup({
    found = true,
    summaryStatus = RecordingSummaryStatus.READY,
    transcriptTokens = 100,
  } = {}) {
    const findCited = {
      execute: jest.fn((query: { recordingId: UUID }) =>
        found
          ? Promise.resolve({
              id: query.recordingId,
              name: 'Bauausschuss',
              uploadedAt,
            })
          : Promise.reject(new RecordingNotFoundError(query.recordingId)),
      ),
    };
    const summaries = {
      findByRecordingId: jest
        .fn()
        .mockResolvedValue(summaryStatus && summary(summaryStatus)),
    };
    const speakers = {
      transcriptOf: jest.fn().mockResolvedValue({
        turns: toTranscriptTurns(segments),
        speakers: [
          {
            number: 1,
            label: 'speaker_0',
            name: 'Daniel Benner',
            suggested: false,
          },
          { number: 2, label: 'speaker_1', name: null, suggested: false },
          {
            number: 3,
            label: 'speaker_2',
            name: 'Anna Weber',
            suggested: true,
          },
        ],
      }),
    };
    const countTokens = {
      execute: jest.fn().mockReturnValue(transcriptTokens),
    };
    return {
      useCase: new GetRecordingChatContextUseCase(
        findCited as never,
        summaries as never,
        speakers as never,
        countTokens as never,
      ),
      findCited,
    };
  }

  const query = new GetRecordingChatContextQuery(
    recordingId,
    workspaceId,
    1000,
  );

  it('returns the generated summary and the transcript as speaker lines, with the speakers named as they are named now and which names are suggestions', async () => {
    const { useCase } = setup();

    await expect(useCase.execute(query)).resolves.toEqual({
      name: 'Bauausschuss',
      uploadedAt,
      summary: '## Betreff\n\nDaniel Benner leitet, Speaker 2 protokolliert.',
      transcriptLines: [
        '[00:00:00.000 - 00:00:02.000] Daniel Benner: Ich eröffne die Sitzung.',
        '[00:00:02.500 - 00:00:03.000] Speaker 2: Danke.',
        '[00:00:03.500 - 00:00:05.000] Anna Weber: Mein Name ist Anna Weber.',
      ],
      transcriptOmitted: false,
      namedSpeakers: [
        { label: 'Speaker 1', name: 'Daniel Benner', suggested: false },
        { label: 'Speaker 3', name: 'Anna Weber', suggested: true },
      ],
    });
  });

  it('leaves out a transcript over the token budget but keeps the summary', async () => {
    const { useCase } = setup({ transcriptTokens: 1001 });

    await expect(useCase.execute(query)).resolves.toMatchObject({
      summary: expect.stringContaining('## Betreff') as string,
      transcriptLines: [],
      transcriptOmitted: true,
    });
  });

  it('gives no summary while it is still being written', async () => {
    const { useCase } = setup({
      summaryStatus: RecordingSummaryStatus.RUNNING,
    });

    await expect(useCase.execute(query)).resolves.toMatchObject({
      summary: null,
    });
  });

  it('is not found when the chat could not cite the recording', async () => {
    const { useCase, findCited } = setup({ found: false });

    await expect(useCase.execute(query)).rejects.toThrow(
      RecordingNotFoundError,
    );
    expect(findCited.execute).toHaveBeenCalledWith(
      expect.objectContaining({ recordingId, workspaceId }),
    );
  });
});
