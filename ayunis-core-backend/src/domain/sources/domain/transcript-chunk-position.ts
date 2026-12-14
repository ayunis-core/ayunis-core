/**
 * Marks the chunks of a transcript's summary, which are indexed under the
 * same source as its transcript chunks; those carry a time range instead.
 */
export const TRANSCRIPT_SUMMARY_CHUNK_KIND = 'summary';

export type TranscriptSummaryChunkMeta = {
  kind: typeof TRANSCRIPT_SUMMARY_CHUNK_KIND;
};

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
