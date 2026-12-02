import type { UUID } from 'crypto';
import { TextSourceContentChunk } from 'src/domain/sources/domain/source-content-chunk.entity';
import type { TranscriptSegment } from 'src/domain/transcriptions/domain/recording-transcript';
import {
  formatTurn,
  speakerNumbersIn,
  toTranscriptTurns,
  type TranscriptTurn,
} from 'src/domain/transcriptions/domain/transcript-turns';

/** Same size as the document splitter's chunks; a longer single turn stays whole. */
const MAX_CHUNK_CHARACTERS = 2000;

/**
 * Marks the chunks of a transcript's summary, which are indexed under the
 * same source as its transcript chunks; those carry a time range instead.
 */
export const TRANSCRIPT_SUMMARY_CHUNK_KIND = 'summary';

export type TranscriptSummaryChunkMeta = {
  kind: typeof TRANSCRIPT_SUMMARY_CHUNK_KIND;
};

/** Where a transcript chunk lies in the recording, kept in the chunk's meta. */
export interface TranscriptChunkMeta {
  fileName: string;
  /** Seconds from the start of the recording. */
  start: number;
  end: number;
  /** The provider's speaker labels of the turns in the chunk. */
  speakers: string[];
}

/** Where a chunk of a transcript's source lies: in its summary or in a time range. */
export type TranscriptChunkPosition =
  | { kind: typeof TRANSCRIPT_SUMMARY_CHUNK_KIND }
  | {
      kind: 'transcript';
      start: number;
      end: number;
      /** Numbered as in the transcript text, not the provider's labels. */
      speakerNumbers: number[];
    };

export function transcriptChunkPosition(
  chunk: TextSourceContentChunk,
): TranscriptChunkPosition {
  const { meta } = chunk;
  if (meta.kind === TRANSCRIPT_SUMMARY_CHUNK_KIND) {
    return { kind: TRANSCRIPT_SUMMARY_CHUNK_KIND };
  }
  return {
    kind: 'transcript',
    start: typeof meta.start === 'number' ? meta.start : 0,
    end: typeof meta.end === 'number' ? meta.end : 0,
    speakerNumbers: speakerNumbersIn(chunk.content),
  };
}

/**
 * Groups whole speaker turns into searchable chunks, so every match can be
 * traced to its time range in the recording. Lines read like the transcript
 * text: `[start - end] Speaker N: text`.
 */
export function transcriptChunks(
  segments: TranscriptSegment[],
  fileName: string,
): TextSourceContentChunk[] {
  const chunks: TextSourceContentChunk[] = [];
  let lines: string[] = [];
  let meta: TranscriptChunkMeta | null = null;
  const flush = () => {
    if (meta)
      chunks.push(
        new TextSourceContentChunk({
          content: lines.join('\n'),
          meta: { ...meta },
        }),
      );
    lines = [];
    meta = null;
  };
  for (const turn of toTranscriptTurns(segments)) {
    const line = formatTurn(turn);
    const length = lines.reduce((sum, current) => sum + current.length + 1, 0);
    if (meta && length + line.length > MAX_CHUNK_CHARACTERS) flush();
    meta ??= { fileName, start: turn.start, end: turn.end, speakers: [] };
    meta.end = Math.max(meta.end, turn.end);
    if (turn.speakerId !== undefined && !meta.speakers.includes(turn.speakerId))
      meta.speakers.push(turn.speakerId);
    lines.push(line);
  }
  flush();
  return chunks;
}

/**
 * The id of the transcript chunk that contains each turn: the chunk with the
 * turn's line, else one whose time range holds the turn (a chunk written
 * before its lines were formatted as now), else null.
 */
export function chunkIdsOfTurns(
  turns: TranscriptTurn[],
  chunks: TextSourceContentChunk[],
): (UUID | null)[] {
  const transcript = chunks.filter(
    (chunk) => transcriptChunkPosition(chunk).kind === 'transcript',
  );
  const byLine = new Map<string, UUID>();
  for (const chunk of transcript) {
    for (const line of chunk.content.split('\n')) {
      if (!byLine.has(line)) byLine.set(line, chunk.id);
    }
  }
  return turns.map(
    (turn) =>
      byLine.get(formatTurn(turn)) ?? chunkHoldingTime(turn, transcript),
  );
}

function chunkHoldingTime(
  turn: TranscriptTurn,
  chunks: TextSourceContentChunk[],
): UUID | null {
  const chunk = chunks.find((candidate) => {
    const position = transcriptChunkPosition(candidate);
    return (
      position.kind === 'transcript' &&
      position.start <= turn.start &&
      turn.end <= position.end
    );
  });
  return chunk?.id ?? null;
}
