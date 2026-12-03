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
  /** The chunks of the transcript, without those of its summary; unordered. */
  abstract findTranscriptChunks(
    sourceId: UUID,
  ): Promise<TextSourceContentChunk[]>;
  /**
   * Adds the summary chunks to a READY or REINDEXING transcript source that
   * has none yet, locking the source until the ambient transaction ends.
   */
  abstract addSummaryChunks(
    sourceId: UUID,
    chunks: TextSourceContentChunk[],
  ): Promise<SummaryChunksOutcome>;
  /**
   * Replaces the summary chunks of a READY or REINDEXING transcript source,
   * locking the source until the ambient transaction ends. Returns the ids of
   * the removed chunks, or null when the source is gone or not indexed.
   */
  abstract replaceSummaryChunks(
    sourceId: UUID,
    chunks: TextSourceContentChunk[],
  ): Promise<UUID[] | null>;
  /**
   * Makes a READY or REINDEXING source forget its uploaded audio, if that is
   * still `storageKey`. True when the source let go of it, so the caller may
   * remove the file.
   */
  abstract releaseAudio(sourceId: UUID, storageKey: string): Promise<boolean>;
}
