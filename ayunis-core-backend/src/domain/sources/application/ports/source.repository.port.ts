import type { SourceProcessingErrorCode } from 'src/domain/sources/domain/source-processing-error-code.enum';
import type { UUID } from 'crypto';
import type { TextSource } from 'src/domain/sources/domain/sources/text-source.entity';
import type { DataSource } from 'src/domain/sources/domain/sources/data-source.entity';
import type { Source } from 'src/domain/sources/domain/source.entity';
import type { TextSourceContentChunk } from 'src/domain/sources/domain/source-content-chunk.entity';
import type { SourceStatus } from 'src/domain/sources/domain/source-status.enum';
import type { SourceCreator } from 'src/domain/sources/domain/source-creator.enum';
import type { SourceCitationTarget } from 'src/domain/sources/application/models/source-citation-target.model';

export type SourceDeletionTarget = Pick<Source, 'id' | 'status' | 'storageKey'>;

export abstract class SourceRepository {
  abstract findById(id: UUID): Promise<TextSource | DataSource | null>;
  abstract findByIds(ids: UUID[]): Promise<Source[]>;
  /**
   * What deleting needs to know about each source. Unlike `findByIds` it
   * never reads the parsed rows of table sources, which can be megabytes each.
   */
  abstract findDeletionTargets(ids: UUID[]): Promise<SourceDeletionTarget[]>;
  abstract findByKnowledgeBaseId(knowledgeBaseId: UUID): Promise<Source[]>;
  /** Writes content only while the existing source is processing, without recreating deleted rows. */
  abstract saveProcessingTextSourceContent(
    source: TextSource,
    content: { text: string; chunks: TextSourceContentChunk[] },
  ): Promise<boolean>;
  abstract findStaleProcessingSourceIds(
    staleBefore: Date,
    limit: number,
  ): Promise<UUID[]>;
  abstract save(source: Source): Promise<Source>;
  /** Atomically update status only if the current status matches `fromStatus`. Returns true if the row was updated. */
  abstract updateStatusConditionally(
    sourceId: UUID,
    fromStatus: SourceStatus,
    toStatus: SourceStatus,
    updates?: Partial<{
      processingError: string | null;
      processingErrorCode: SourceProcessingErrorCode | null;
    }>,
  ): Promise<boolean>;
  /**
   * Refreshes processingStartedAt so the stale-processing cron leaves a
   * long-running job alone. UPDATE-only and guarded on PROCESSING — unlike
   * save(), it can never re-insert a concurrently deleted row. Returns false
   * when the source is gone or no longer processing.
   */
  abstract refreshProcessingHeartbeat(sourceId: UUID): Promise<boolean>;
  /**
   * Writes a CSV source's parsed data. UPDATE-only — returns false instead of
   * resurrecting the row when the source was deleted mid-processing.
   */
  abstract updateCsvSourceData(
    sourceId: UUID,
    data: { headers: string[]; rows: string[][] },
  ): Promise<boolean>;
  abstract extractTextLines(
    sourceId: UUID,
    startLine: number,
    endLine: number,
  ): Promise<{ totalLines: number; text: string } | null>;
  abstract findCitationTarget(
    chunkId: UUID,
  ): Promise<SourceCitationTarget | null>;
  abstract findContentChunksByIds(chunkIds: UUID[]): Promise<
    {
      chunk: TextSourceContentChunk;
      sourceId: UUID;
      sourceName: string;
      sourceCreatedBy: SourceCreator;
    }[]
  >;
  abstract delete(sourceId: UUID): Promise<void>;
  abstract deleteMany(sourceIds: UUID[]): Promise<void>;
  /**
   * Deletes the knowledge base's sources that are FAILED when the delete
   * reaches them. A source whose status changed in a concurrent transaction is
   * re-checked once that transaction commits, so it survives when it is no
   * longer failed.
   */
  abstract deleteFailedByKnowledgeBaseId(
    knowledgeBaseId: UUID,
  ): Promise<Pick<Source, 'id' | 'storageKey'>[]>;
  /**
   * Returns the subset of `candidateIds` that are (a) older than `olderThan`,
   * (b) not attached to a knowledge base, and (c) not referenced by any
   * skill. Used by cross-module cleanup flows that need to confirm a source
   * is truly orphaned before deleting it.
   */
  abstract findUnreferencedIds(
    candidateIds: UUID[],
    olderThan: Date,
    ignoreThreadAssignments?: boolean,
  ): Promise<UUID[]>;
  /**
   * Sources older than `olderThan` that no thread assignment, skill or
   * knowledge base reaches at all, oldest first. The row cascades of user and
   * thread deletion leave such sources behind when their deferred cleanup
   * fails, and the stale-thread sweep starts from assignment rows, so this is
   * the only lookup that still finds them.
   */
  abstract findOrphaned(
    olderThan: Date,
    limit: number,
  ): Promise<Pick<Source, 'id' | 'storageKey'>[]>;
  /**
   * Whether a text source that is indexed or being indexed was recorded with
   * `embeddingModelId`, or is reached by a knowledge base, recording, skill or
   * thread of one of `orgIds`.
   */
  abstract hasIndexedSourceInOrgs(
    embeddingModelId: UUID,
    orgIds: UUID[],
  ): Promise<boolean>;
  /**
   * The subset of `storageKeys` still referenced by any source. Deletion
   * releases an uploaded original only once no source points at it (table
   * uploads share one file across their sheet sources).
   */
  abstract findReferencedStorageKeys(storageKeys: string[]): Promise<string[]>;
  /**
   * Clears the storage key of sources whose original is no longer needed and
   * returns up to `limit` cleared keys: every source reading the file is
   * READY, none is a hidden replacement, and none was uploaded to a chat at
   * or after `chatUploadsBefore`. Files a skill brought into a chat do not
   * count as uploaded to it.
   */
  abstract forgetProcessedOriginals(
    chatUploadsBefore: Date,
    limit: number,
  ): Promise<string[]>;
}
