import { randomUUID, type UUID } from 'crypto';
import type { SearchableRecording } from 'src/domain/recordings/application/models/recording-search.model';
import type { RecordingSpeakerNameRepository } from 'src/domain/recordings/application/ports/recording-speaker-name.repository.port';
import type { SearchableRecordingsService } from 'src/domain/recordings/application/services/searchable-recordings.service';
import type { GetSourceTranscriptTurnsUseCase } from 'src/domain/sources/application/use-cases/get-source-transcript-turns/get-source-transcript-turns.use-case';
import { toTranscriptTurns } from 'src/domain/transcriptions/domain/transcript-turns';
import { ListRecordingTurnsQuery } from './list-recording-turns.query';
import { ListRecordingTurnsUseCase } from './list-recording-turns.use-case';

const recording: SearchableRecording = {
  id: randomUUID(),
  name: 'Gemeinderat März',
  uploadedAt: new Date('2026-03-12T09:00:00Z'),
  audioSourceId: randomUUID(),
};

// Speaker 1 is speaker_7, Speaker 2 speaker_3, Speaker 3 speaker_5; the
// third segment overlaps the second and is listed after the fourth.
const turns = toTranscriptTurns([
  { speakerId: 'speaker_7', start: 0.2, end: 1.4, text: 'Willkommen.' },
  { speakerId: 'speaker_3', start: 1.6, end: 2.8, text: 'Danke.' },
  { start: 3.0, end: 3.5, text: 'Unverständlich.' },
  { speakerId: 'speaker_5', start: 2.5, end: 4.0, text: 'Einspruch.' },
  { speakerId: 'speaker_7', start: 4.2, end: 5.0, text: 'Beschlossen.' },
]);
const chunkIds = turns.map((): UUID => randomUUID());

describe(ListRecordingTurnsUseCase.name, () => {
  function setup(readable: SearchableRecording[] = [recording]) {
    const find = jest.fn().mockResolvedValue(readable);
    const getTurns = {
      execute: jest
        .fn()
        .mockResolvedValue(
          turns.map((turn, index) => ({ turn, chunkId: chunkIds[index] })),
        ),
    };
    const names = {
      findByRecordingId: () =>
        Promise.resolve(
          new Map([['speaker_7', { name: 'Daniel Benner', suggested: false }]]),
        ),
    } as unknown as RecordingSpeakerNameRepository;
    const useCase = new ListRecordingTurnsUseCase(
      { find } as unknown as SearchableRecordingsService,
      getTurns as unknown as GetSourceTranscriptTurnsUseCase,
      names,
    );
    const workspaceId = randomUUID();
    const list = (filter: { speaker?: string; fromSeconds?: number } = {}) =>
      useCase.execute(
        new ListRecordingTurnsQuery(workspaceId, recording.id, filter),
      );
    return { list, find, getTurns, workspaceId };
  }

  it('returns nothing for a recording the chat cannot read, exactly as for an unknown one', async () => {
    const { list, find, getTurns, workspaceId } = setup([]);

    await expect(list()).resolves.toBeNull();
    expect(find).toHaveBeenCalledWith(workspaceId, {
      uploaded: {},
      recordingIds: [recording.id],
    });
    expect(getTurns.execute).not.toHaveBeenCalled();
  });

  it('lists every turn in time order with its speaker named, an unnamed one as "Speaker N", and the chunk that contains it', async () => {
    const { list } = setup();

    await expect(list()).resolves.toEqual({
      recording: {
        id: recording.id,
        name: recording.name,
        uploadedAt: recording.uploadedAt,
      },
      turns: [
        turn(0, 'Daniel Benner'),
        turn(1, 'Speaker 2'),
        turn(3, 'Speaker 3'),
        turn(2, null),
        turn(4, 'Daniel Benner'),
      ],
    });
  });

  it('lists only a speaker\'s turns, matched by whole words of their name or, while unnamed, of "Speaker N"', async () => {
    const { list } = setup();

    await expect(texts(list({ speaker: 'benner' }))).resolves.toEqual([
      'Willkommen.',
      'Beschlossen.',
    ]);
    await expect(texts(list({ speaker: 'Dan' }))).resolves.toEqual([]);
    await expect(texts(list({ speaker: 'Speaker 2' }))).resolves.toEqual([
      'Danke.',
    ]);
    // Speaker 1 is named, so it is found by its name only.
    await expect(texts(list({ speaker: 'Speaker 1' }))).resolves.toEqual([]);
  });

  it('continues with the turns starting at or after fromSeconds', async () => {
    const { list } = setup();

    await expect(texts(list({ fromSeconds: 2.5 }))).resolves.toEqual([
      'Einspruch.',
      'Unverständlich.',
      'Beschlossen.',
    ]);
    await expect(
      texts(list({ speaker: 'Benner', fromSeconds: 1 })),
    ).resolves.toEqual(['Beschlossen.']);
  });
});

function turn(index: number, speaker: string | null) {
  const { start, end, text } = turns[index];
  return { start, end, speaker, text, chunkId: chunkIds[index] };
}

async function texts(
  result: ReturnType<ListRecordingTurnsUseCase['execute']>,
): Promise<string[]> {
  return ((await result)?.turns ?? []).map(({ text }) => text);
}
