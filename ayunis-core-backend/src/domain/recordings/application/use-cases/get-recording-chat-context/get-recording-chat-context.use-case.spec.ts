import { randomUUID, type UUID } from 'crypto';
import { RecordingNotFoundError } from 'src/domain/recordings/application/recordings.errors';
import { recordingSummary } from 'src/domain/recordings/testing/recording-summary.fixtures';
import { RecordingSummaryStatus } from 'src/domain/recordings/domain/recording-summary-status.enum';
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

  const council = {
    templateId: randomUUID(),
    name: 'Ratsprotokoll',
    instructions: 'Gliedere nach Tagesordnungspunkten.',
  };

  function builtIn(status: RecordingSummaryStatus) {
    return recordingSummary({
      recordingId,
      status,
      triggeredByUserId: null,
      content:
        status === RecordingSummaryStatus.READY
          ? '## Betreff\n\n{{speaker:1}} leitet, {{speaker:2}} protokolliert.'
          : null,
    });
  }

  function fromCouncilTemplate(status: RecordingSummaryStatus) {
    return recordingSummary({
      recordingId,
      template: council,
      createdWithRecording: false,
      status,
      content:
        status === RecordingSummaryStatus.READY
          ? '## TOP 1\n\n{{speaker:3}} stellt den Haushalt vor.'
          : null,
    });
  }

  function setup({
    found = true,
    sets = [builtIn(RecordingSummaryStatus.READY)],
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
      findByRecordingId: jest.fn().mockResolvedValue(sets),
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

  it('returns the generated minutes and the transcript as speaker lines, with the speakers named as they are named now and which names are suggestions', async () => {
    const { useCase } = setup();

    await expect(useCase.execute(query)).resolves.toEqual({
      name: 'Bauausschuss',
      uploadedAt,
      summaries: [
        {
          templateName: 'Standard minutes',
          content:
            '## Betreff\n\nDaniel Benner leitet, Speaker 2 protokolliert.',
        },
      ],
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

  it('leaves out a transcript over the token budget but keeps the minutes', async () => {
    const { useCase } = setup({ transcriptTokens: 1001 });

    await expect(useCase.execute(query)).resolves.toMatchObject({
      summaries: [{ content: expect.stringContaining('## Betreff') as string }],
      transcriptLines: [],
      transcriptOmitted: true,
    });
  });

  it('gives every generated set of minutes in the recording order, each by the name its template had, and none still being written or failed', async () => {
    const { useCase } = setup({
      sets: [
        builtIn(RecordingSummaryStatus.READY),
        fromCouncilTemplate(RecordingSummaryStatus.READY),
        fromCouncilTemplate(RecordingSummaryStatus.RUNNING),
        fromCouncilTemplate(RecordingSummaryStatus.FAILED),
      ],
    });

    const { summaries } = await useCase.execute(query);

    expect(summaries).toEqual([
      {
        templateName: 'Standard minutes',
        content: '## Betreff\n\nDaniel Benner leitet, Speaker 2 protokolliert.',
      },
      {
        templateName: 'Ratsprotokoll',
        content: '## TOP 1\n\nAnna Weber stellt den Haushalt vor.',
      },
    ]);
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
