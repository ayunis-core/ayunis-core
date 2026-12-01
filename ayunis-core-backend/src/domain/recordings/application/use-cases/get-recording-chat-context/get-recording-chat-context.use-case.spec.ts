import { randomUUID, type UUID } from 'crypto';
import { RecordingNotFoundError } from 'src/domain/recordings/application/recordings.errors';
import { RecordingSummaryStatus } from 'src/domain/recordings/domain/recording-summary-status.enum';
import { RecordingSummary } from 'src/domain/recordings/domain/recording-summary.entity';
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
  ];

  function summary(status: RecordingSummaryStatus) {
    return new RecordingSummary({
      recordingId,
      runId: randomUUID(),
      status,
      triggeredByUserId: null,
      content: status === RecordingSummaryStatus.READY ? '## Betreff' : null,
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
    const recordings = {
      findAudio: jest
        .fn()
        .mockResolvedValue(
          new Map([[recordingId, { sourceId: randomUUID() }]]),
        ),
    };
    const summaries = {
      findByRecordingId: jest
        .fn()
        .mockResolvedValue(summaryStatus && summary(summaryStatus)),
    };
    const getSegments = { execute: jest.fn().mockResolvedValue(segments) };
    const countTokens = {
      execute: jest.fn().mockReturnValue(transcriptTokens),
    };
    return {
      useCase: new GetRecordingChatContextUseCase(
        findCited as never,
        recordings as never,
        summaries as never,
        getSegments as never,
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

  it('returns the generated summary and the transcript as speaker lines', async () => {
    const { useCase } = setup();

    await expect(useCase.execute(query)).resolves.toEqual({
      name: 'Bauausschuss',
      uploadedAt,
      summary: '## Betreff',
      transcriptLines: [
        '[00:00:00.000 - 00:00:02.000] Speaker 1: Ich eröffne die Sitzung.',
        '[00:00:02.500 - 00:00:03.000] Speaker 2: Danke.',
      ],
      transcriptOmitted: false,
    });
  });

  it('leaves out a transcript over the token budget but keeps the summary', async () => {
    const { useCase } = setup({ transcriptTokens: 1001 });

    await expect(useCase.execute(query)).resolves.toMatchObject({
      summary: '## Betreff',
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
