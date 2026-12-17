import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { randomUUID, type UUID } from 'crypto';
import { Repository, type EntityManager } from 'typeorm';
import {
  SourceTranscriptRepository,
  type SummaryChunksOutcome,
} from 'src/domain/sources/application/ports/source-transcript.repository.port';
import { TRANSCRIPT_SUMMARY_CHUNK_KIND } from 'src/domain/sources/domain/transcript-chunk-position';
import { TextSourceContentChunk } from 'src/domain/sources/domain/source-content-chunk.entity';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';
import type { TranscriptSegment } from 'src/domain/transcriptions/domain/recording-transcript';
import { SourceTranscriptSegmentRecord } from './schema/source-transcript-segment.record';

// Keeps one INSERT well below PostgreSQL's 65,535 bind parameters.
const INSERT_BATCH_SIZE = 1000;

@Injectable()
export class LocalSourceTranscriptRepository extends SourceTranscriptRepository {
  constructor(
    @InjectRepository(SourceTranscriptSegmentRecord)
    private readonly defaultRepository: Repository<SourceTranscriptSegmentRecord>,
    private readonly txHost: TransactionHost<TransactionalAdapterTypeOrm>,
  ) {
    super();
  }

  private get repository(): Repository<SourceTranscriptSegmentRecord> {
    const transactionManager = this.txHost.tx as EntityManager | undefined;
    return (
      transactionManager?.getRepository(SourceTranscriptSegmentRecord) ??
      this.defaultRepository
    );
  }

  async replace(sourceId: UUID, segments: TranscriptSegment[]): Promise<void> {
    await this.repository.delete({ sourceId });
    const records = segments.map((segment, position) =>
      this.repository.create({
        id: randomUUID(),
        sourceId,
        position,
        startSeconds: segment.start,
        endSeconds: segment.end,
        speaker: segment.speakerId ?? null,
        text: segment.text,
      }),
    );
    for (let index = 0; index < records.length; index += INSERT_BATCH_SIZE) {
      await this.repository.insert(
        records.slice(index, index + INSERT_BATCH_SIZE),
      );
    }
  }

  async findBySourceId(sourceId: UUID): Promise<TranscriptSegment[]> {
    const records = await this.repository.find({
      where: { sourceId },
      order: { position: 'ASC' },
    });
    return records.map((record) => ({
      text: record.text,
      start: record.startSeconds,
      end: record.endSeconds,
      ...(record.speaker !== null && { speakerId: record.speaker }),
    }));
  }

  async findTranscriptChunks(
    sourceId: UUID,
  ): Promise<TextSourceContentChunk[]> {
    const rows: {
      id: UUID;
      content: string;
      meta: Record<string, unknown>;
    }[] = await this.repository.manager.query(
      `SELECT id, content, meta FROM source_content_chunks
       WHERE "sourceId" = $1 AND meta->>'kind' IS DISTINCT FROM $2`,
      [sourceId, TRANSCRIPT_SUMMARY_CHUNK_KIND],
    );
    return rows.map((row) => new TextSourceContentChunk(row));
  }

  async addSummaryChunks(
    sourceId: UUID,
    summaryId: UUID,
    chunks: TextSourceContentChunk[],
  ): Promise<SummaryChunksOutcome> {
    if (!(await this.lockIndexedSource(sourceId))) return 'source_gone';
    const summarized: unknown[] = await this.repository.manager.query(
      `SELECT 1 FROM source_content_chunks
       WHERE "sourceId" = $1 AND meta->>'kind' = $2 AND meta->>'summaryId' = $3
       LIMIT 1`,
      [sourceId, TRANSCRIPT_SUMMARY_CHUNK_KIND, summaryId],
    );
    if (summarized.length > 0) return 'already_added';
    await this.insertChunks(sourceId, chunks);
    return 'added';
  }

  async replaceSummaryChunks(
    sourceId: UUID,
    summaryId: UUID,
    chunks: TextSourceContentChunk[],
  ): Promise<UUID[] | null> {
    if (!(await this.lockIndexedSource(sourceId))) return null;
    const [removed]: [{ id: UUID }[], number] =
      await this.repository.manager.query(
        `DELETE FROM source_content_chunks
         WHERE "sourceId" = $1 AND meta->>'kind' = $2 AND meta->>'summaryId' = $3
         RETURNING id`,
        [sourceId, TRANSCRIPT_SUMMARY_CHUNK_KIND, summaryId],
      );
    await this.insertChunks(sourceId, chunks);
    return removed.map(({ id }) => id);
  }

  async removeSummaryChunks(sourceId: UUID, summaryId: UUID): Promise<UUID[]> {
    await this.repository.manager.query(
      'SELECT 1 FROM sources WHERE id = $1 FOR UPDATE',
      [sourceId],
    );
    const [removed]: [{ id: UUID }[], number] =
      await this.repository.manager.query(
        `DELETE FROM source_content_chunks
         WHERE "sourceId" = $1 AND meta->>'kind' = $2 AND meta->>'summaryId' = $3
         RETURNING id`,
        [sourceId, TRANSCRIPT_SUMMARY_CHUNK_KIND, summaryId],
      );
    return removed.map(({ id }) => id);
  }

  // A source being re-indexed takes the summary too: the re-index re-reads
  // the chunks under this same lock before replacing the index.
  private async lockIndexedSource(sourceId: UUID): Promise<boolean> {
    const locked: unknown[] = await this.repository.manager.query(
      'SELECT 1 FROM sources WHERE id = $1 AND status IN ($2, $3) FOR UPDATE',
      [sourceId, SourceStatus.READY, SourceStatus.REINDEXING],
    );
    return locked.length > 0;
  }

  private async insertChunks(
    sourceId: UUID,
    chunks: TextSourceContentChunk[],
  ): Promise<void> {
    await this.repository.manager.query(
      `INSERT INTO source_content_chunks (id, content, meta, "sourceId")
       SELECT id, content, meta, $4
       FROM unnest($1::varchar[], $2::text[], $3::jsonb[]) AS chunk(id, content, meta)`,
      [
        chunks.map(({ id }) => id),
        chunks.map(({ content }) => content),
        chunks.map(({ meta }) => JSON.stringify(meta)),
        sourceId,
      ],
    );
  }
}
