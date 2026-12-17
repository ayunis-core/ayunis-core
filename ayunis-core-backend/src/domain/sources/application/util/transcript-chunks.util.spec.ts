import { TextSourceContentChunk } from 'src/domain/sources/domain/source-content-chunk.entity';
import {
  formatTurn,
  toTranscriptTurns,
} from 'src/domain/transcriptions/domain/transcript-turns';
import { TRANSCRIPT_SUMMARY_CHUNK_KIND } from 'src/domain/sources/domain/transcript-chunk-position';
import { chunkIdsOfTurns, transcriptChunks } from './transcript-chunks.util';

describe('TextSourceContentChunk.transcriptPosition', () => {
  it('numbers the speakers of a transcript chunk as the transcript text does, not by the provider labels', () => {
    const [chunk] = transcriptChunks(
      [
        { speakerId: 'speaker_7', start: 0.2, end: 1.4, text: 'Willkommen.' },
        { speakerId: 'speaker_3', start: 1.6, end: 2.8, text: 'Danke.' },
        { speakerId: 'speaker_7', start: 3, end: 3.9, text: 'Beschlossen.' },
      ],
      'sitzung.mp3',
    );

    expect(chunk.transcriptPosition()).toEqual({
      kind: 'transcript',
      start: 0.2,
      end: 3.9,
      speakerNumbers: [1, 2],
    });
  });

  it('marks a chunk of a summary with the summary it is part of', () => {
    const summaryId = '8b0d7f3e-2c1a-4e5b-9f6d-1a2b3c4d5e6f';
    const chunk = new TextSourceContentChunk({
      content: '## Beschlüsse\n- Der Haushalt 2026 ist beschlossen.',
      meta: { kind: TRANSCRIPT_SUMMARY_CHUNK_KIND, summaryId },
    });

    expect(chunk.transcriptPosition()).toEqual({ kind: 'summary', summaryId });
  });
});

describe('chunkIdsOfTurns', () => {
  const turnsOf = (count: number) =>
    toTranscriptTurns(
      Array.from({ length: count }, (_, index) => ({
        speakerId: `speaker_${index % 2}`,
        start: index * 10,
        end: index * 10 + 9,
        text: `Beitrag ${index} ${'x'.repeat(500)}`,
      })),
    );

  it('gives every turn the chunk that contains its line, so citing the turn shows it', () => {
    const turns = turnsOf(12);
    const chunks = transcriptChunks(
      turns.map(({ speakerId, start, end, text }) => ({
        speakerId,
        start,
        end,
        text,
      })),
      'sitzung.mp3',
    );
    expect(chunks.length).toBeGreaterThan(2);

    const ids = chunkIdsOfTurns(turns, [...chunks].reverse());

    turns.forEach((turn, index) => {
      const chunk = chunks.find(({ id }) => id === ids[index]);
      expect(chunk?.content.split('\n')).toContain(formatTurn(turn));
    });
  });

  it('falls back to the chunk whose time range holds the turn when no line matches, e.g. one indexed before the turns were formatted differently', () => {
    const [first, second] = turnsOf(2);
    const early = new TextSourceContentChunk({
      content: 'Speaker 1: anders formatiert',
      meta: { start: 0, end: 9 },
    });
    const late = new TextSourceContentChunk({
      content: 'Speaker 2: anders formatiert',
      meta: { start: 10, end: 19 },
    });

    expect(chunkIdsOfTurns([first, second], [late, early])).toEqual([
      early.id,
      late.id,
    ]);
  });

  it('gives a turn in no chunk none, rather than one that does not contain it', () => {
    const [turn] = turnsOf(1);
    const summary = new TextSourceContentChunk({
      content: formatTurn(turn),
      meta: { kind: TRANSCRIPT_SUMMARY_CHUNK_KIND },
    });
    const elsewhere = new TextSourceContentChunk({
      content: 'Speaker 1: später',
      meta: { start: 100, end: 120 },
    });

    expect(chunkIdsOfTurns([turn], [summary, elsewhere])).toEqual([null]);
  });
});
