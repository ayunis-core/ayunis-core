import type { UUID } from 'crypto';
import type { TextSourceContentChunk } from 'src/domain/sources/domain/source-content-chunk.entity';
import type { TranscriptSegment } from 'src/domain/transcriptions/domain/recording-transcript';

/** What adding a transcript's summary chunks did. */
export type SummaryChunksOutcome = 'added' | 'already_added' | 'source_gone';

export abstract class SourceTranscriptRepository {
  /** Replaces the source's segments; joins the ambient transaction. */
  abstract replace(
    sourceId: UUID,
    segments: TranscriptSegment[],
  ): Promise<void>;
  /** The segments in transcript order. */
  abstract findBySourceId(sourceId: UUID): Promise<TranscriptSegment[]>;
  /** The chunks of the transcript, without those of its summaries; unordered. */
  abstract findTranscriptChunks(
    sourceId: UUID,
  ): Promise<TextSourceContentChunk[]>;
  /**
   * Adds a summary's chunks to a READY or REINDEXING transcript source that
   * has none of that summary yet, locking the source until the ambient
   * transaction ends.
   */
  abstract addSummaryChunks(
    sourceId: UUID,
    summaryId: UUID,
    chunks: TextSourceContentChunk[],
  ): Promise<SummaryChunksOutcome>;
  /**
   * Replaces a summary's chunks on a READY or REINDEXING transcript source,
   * locking the source until the ambient transaction ends; the chunks of its
   * other summaries stay. Returns the ids of the removed chunks, or null when
   * the source is gone or not indexed.
   */
  abstract replaceSummaryChunks(
    sourceId: UUID,
    summaryId: UUID,
    chunks: TextSourceContentChunk[],
  ): Promise<UUID[] | null>;
  /**
   * Removes a summary's chunks, locking the source until the ambient
   * transaction ends, whatever its status. Returns the ids of the removed
   * chunks.
   */
  abstract removeSummaryChunks(
    sourceId: UUID,
    summaryId: UUID,
  ): Promise<UUID[]>;
}
