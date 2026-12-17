import type { UUID } from 'crypto';

/**
 * Marks the chunks of a transcript's summaries, which are indexed under the
 * same source as its transcript chunks; those carry a time range instead.
 */
export const TRANSCRIPT_SUMMARY_CHUNK_KIND = 'summary';

export type TranscriptSummaryChunkMeta = {
  kind: typeof TRANSCRIPT_SUMMARY_CHUNK_KIND;
  /** The summary the chunk is part of; a transcript may have several. */
  summaryId: UUID;
};

/** Where a chunk of a transcript's source lies: in one of its summaries or in a time range. */
export type TranscriptChunkPosition =
  | {
      kind: typeof TRANSCRIPT_SUMMARY_CHUNK_KIND;
      /** Null only for a chunk indexed without it, which none should be. */
      summaryId: UUID | null;
    }
  | {
      kind: 'transcript';
      start: number;
      end: number;
      /** Numbered as in the transcript text, not the provider's labels. */
      speakerNumbers: number[];
    };
