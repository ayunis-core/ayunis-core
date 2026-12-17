import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { randomUUID } from 'crypto';
import { DataSource, EntitySchema } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { TRANSCRIPT_SUMMARY_CHUNK_KIND } from 'src/domain/sources/domain/transcript-chunk-position';
import { TextSourceContentChunk } from 'src/domain/sources/domain/source-content-chunk.entity';
import type { TranscriptSegment } from 'src/domain/transcriptions/domain/recording-transcript';
import { LocalSourceTranscriptRepository } from './local-source-transcript.repository';
import { SourceTranscriptSegmentRecord } from './schema/source-transcript-segment.record';

const sourceSchema = new EntitySchema<{ id: string; status: string | null }>({
  name: 'SourceRecord',
  tableName: 'sources',
  columns: {
    id: { type: String, primary: true },
    status: { type: String, nullable: true },
  },
});

const chunkSchema = new EntitySchema<{
  id: string;
  createdAt: Date;
  updatedAt: Date;
  content: string;
  meta: unknown;
  sourceId: string;
}>({
  name: 'SourceContentChunkRecord',
  tableName: 'source_content_chunks',
  columns: {
    id: { type: String, primary: true },
    createdAt: { type: 'timestamp', createDate: true },
    updatedAt: { type: 'timestamp', updateDate: true },
    content: { type: String },
    meta: { type: 'jsonb' },
    sourceId: { type: String },
  },
});

const segmentSchema = new EntitySchema<SourceTranscriptSegmentRecord>({
  name: 'SourceTranscriptSegmentRecord',
  target: SourceTranscriptSegmentRecord,
  tableName: 'source_transcript_segments',
  columns: {
    id: { type: String, primary: true },
    createdAt: { type: 'timestamp', createDate: true },
    updatedAt: { type: 'timestamp', updateDate: true },
    sourceId: { type: String },
    position: { type: Number },
    startSeconds: { type: 'double precision' },
    endSeconds: { type: 'double precision' },
    speaker: { type: String, nullable: true },
    text: { type: 'text' },
  },
  indices: [{ columns: ['sourceId', 'position'], unique: true }],
  relations: {
    source: {
      type: 'many-to-one',
      target: 'SourceRecord',
      joinColumn: { name: 'sourceId' },
      onDelete: 'CASCADE',
    },
  },
});

describe('Recording transcript segments', () => {
  let dataSource: DataSource;
  let schemaName: string;
  let repository: LocalSourceTranscriptRepository;

  beforeAll(async () => {
    schemaName = `transcript_${randomUUID().replaceAll('-', '')}`;
    dataSource = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      schema: schemaName,
      entities: [sourceSchema, segmentSchema, chunkSchema],
      migrations: [],
      migrationsRun: false,
    });
    await dataSource.initialize();
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.createSchema(schemaName, true);
    await queryRunner.release();
    await dataSource.synchronize();
    const adapter = new TransactionalAdapterTypeOrm({
      dataSourceToken: DataSource,
    });
    repository = new LocalSourceTranscriptRepository(
      dataSource.getRepository(SourceTranscriptSegmentRecord),
      new TransactionHost<TransactionalAdapterTypeOrm>({
        ...adapter.optionsFactory(dataSource),
        connectionName: undefined,
        enableTransactionProxy: false,
        defaultTxOptions: {},
        extraProviderTokens: [],
      }),
    );
  }, 30_000);

  afterAll(async () => {
    if (!dataSource?.isInitialized) return;
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.dropSchema(schemaName, true, true);
    await queryRunner.release();
    await dataSource.destroy();
  }, 30_000);

  it('replaces the transcript of a re-processed recording, in order, with the speaker labels apart from the text', async () => {
    const sourceId = randomUUID();
    await dataSource.getRepository('SourceRecord').insert({ id: sourceId });
    const earlier: TranscriptSegment[] = Array.from(
      { length: 1001 },
      (_, index) => ({ text: `Teil ${index}`, start: index, end: index + 1 }),
    );
    const transcript: TranscriptSegment[] = [
      { text: 'Wir beginnen.', start: 0.5, end: 2, speakerId: 'speaker_0' },
      { text: 'Einverstanden.', start: 2.5, end: 3 },
    ];

    await repository.replace(sourceId, earlier);
    await expect(repository.findBySourceId(sourceId)).resolves.toHaveLength(
      1001,
    );
    await repository.replace(sourceId, transcript);

    await expect(repository.findBySourceId(sourceId)).resolves.toEqual(
      transcript,
    );
  });

  describe('summary chunks', () => {
    const summaryId = randomUUID();
    const otherSummaryId = randomUUID();
    const summaryChunk = (content: string, ofSummary = summaryId) =>
      new TextSourceContentChunk({
        content,
        meta: { kind: TRANSCRIPT_SUMMARY_CHUNK_KIND, summaryId: ofSummary },
      });

    async function inTransaction<T>(
      run: (transactional: LocalSourceTranscriptRepository) => Promise<T>,
    ): Promise<T> {
      const runner = dataSource.createQueryRunner();
      await runner.startTransaction();
      try {
        await runner.query(`SET LOCAL search_path TO "${schemaName}"`);
        const result = await run(
          new LocalSourceTranscriptRepository(
            dataSource.getRepository(SourceTranscriptSegmentRecord),
            { tx: runner.manager } as never,
          ),
        );
        await runner.commitTransaction();
        return result;
      } catch (error) {
        await runner.rollbackTransaction();
        throw error;
      } finally {
        await runner.release();
      }
    }

    async function summaryContents(sourceId: string): Promise<string[]> {
      const rows: { content: string }[] = await dataSource.query(
        `SELECT content FROM "${schemaName}".source_content_chunks
         WHERE "sourceId" = $1 AND meta->>'kind' = $2 ORDER BY content`,
        [sourceId, TRANSCRIPT_SUMMARY_CHUNK_KIND],
      );
      return rows.map(({ content }) => content);
    }

    it("lists a transcript's chunks without its summary chunks or another source's chunks", async () => {
      const [sourceId, otherId] = [randomUUID(), randomUUID()];
      await dataSource.getRepository('SourceRecord').insert([
        { id: sourceId, status: 'ready' },
        { id: otherId, status: 'ready' },
      ]);
      const insert = (id: string, source: string, meta: object) =>
        dataSource.query(
          `INSERT INTO "${schemaName}".source_content_chunks (id, content, meta, "sourceId")
           VALUES ($1, $2, $3, $4)`,
          [id, `Inhalt ${id}`, JSON.stringify(meta), source],
        );
      const transcriptIds = [randomUUID(), randomUUID()];
      await insert(transcriptIds[0], sourceId, { start: 0, end: 2 });
      await insert(transcriptIds[1], sourceId, { start: 2, end: 4 });
      await insert(randomUUID(), sourceId, {
        kind: TRANSCRIPT_SUMMARY_CHUNK_KIND,
        summaryId,
      });
      await insert(randomUUID(), otherId, { start: 0, end: 2 });

      const chunks = await inTransaction((repo) =>
        repo.findTranscriptChunks(sourceId),
      );

      expect(new Set(chunks.map(({ id }) => id))).toEqual(
        new Set(transcriptIds),
      );
      expect(chunks).toHaveLength(2);
      expect(chunks.find(({ id }) => id === transcriptIds[1])).toMatchObject({
        content: `Inhalt ${transcriptIds[1]}`,
        meta: { start: 2, end: 4 },
      });
    });

    it('adds each summary of a ready transcript once, so a retried job does not index it twice and another summary is indexed beside it', async () => {
      const sourceId = randomUUID();
      await dataSource
        .getRepository('SourceRecord')
        .insert({ id: sourceId, status: 'ready' });

      await expect(
        inTransaction((repo) =>
          repo.addSummaryChunks(sourceId, summaryId, [
            summaryChunk('## Thema'),
            summaryChunk('## Beschlüsse'),
          ]),
        ),
      ).resolves.toBe('added');
      await expect(
        inTransaction((repo) =>
          repo.addSummaryChunks(sourceId, summaryId, [
            summaryChunk('## Anders'),
          ]),
        ),
      ).resolves.toBe('already_added');
      await expect(
        inTransaction((repo) =>
          repo.addSummaryChunks(sourceId, otherSummaryId, [
            summaryChunk('## Entscheidungen', otherSummaryId),
          ]),
        ),
      ).resolves.toBe('added');

      await expect(summaryContents(sourceId)).resolves.toEqual([
        '## Beschlüsse',
        '## Entscheidungen',
        '## Thema',
      ]);
    });

    it('adds a summary to a transcript being re-indexed, so a model change does not fail the summary', async () => {
      const sourceId = randomUUID();
      await dataSource
        .getRepository('SourceRecord')
        .insert({ id: sourceId, status: 'reindexing' });

      await expect(
        inTransaction((repo) =>
          repo.addSummaryChunks(sourceId, summaryId, [
            summaryChunk('## Thema'),
          ]),
        ),
      ).resolves.toBe('added');
      await expect(summaryContents(sourceId)).resolves.toEqual(['## Thema']);
    });

    it('adds nothing to a transcript that is gone or not ready', async () => {
      const processingId = randomUUID();
      await dataSource
        .getRepository('SourceRecord')
        .insert({ id: processingId, status: 'processing' });

      for (const sourceId of [processingId, randomUUID()]) {
        await expect(
          inTransaction((repo) =>
            repo.addSummaryChunks(sourceId, summaryId, [
              summaryChunk('## Thema'),
            ]),
          ),
        ).resolves.toBe('source_gone');
        await expect(summaryContents(sourceId)).resolves.toEqual([]);
      }
    });

    it("replaces an edited summary's chunks and keeps the transcript chunks and the transcript's other summaries", async () => {
      const sourceId = randomUUID();
      await dataSource
        .getRepository('SourceRecord')
        .insert({ id: sourceId, status: 'ready' });
      const generated = [summaryChunk('## Thema'), summaryChunk('## Alt')];
      await inTransaction((repo) =>
        repo.addSummaryChunks(sourceId, summaryId, generated),
      );
      await inTransaction((repo) =>
        repo.addSummaryChunks(sourceId, otherSummaryId, [
          summaryChunk('## Andere Vorlage', otherSummaryId),
        ]),
      );
      const transcriptChunkId = randomUUID();
      await dataSource.query(
        `INSERT INTO "${schemaName}".source_content_chunks (id, content, meta, "sourceId")
         VALUES ($1, 'Speaker 1: Guten Morgen', '{"start": 0, "end": 2}', $2)`,
        [transcriptChunkId, sourceId],
      );

      const removed = await inTransaction((repo) =>
        repo.replaceSummaryChunks(sourceId, summaryId, [
          summaryChunk('## Neu'),
        ]),
      );

      expect(new Set(removed)).toEqual(new Set(generated.map(({ id }) => id)));
      await expect(summaryContents(sourceId)).resolves.toEqual([
        '## Andere Vorlage',
        '## Neu',
      ]);
      const [transcript]: { id: string }[] = await dataSource.query(
        `SELECT id FROM "${schemaName}".source_content_chunks WHERE id = $1`,
        [transcriptChunkId],
      );
      expect(transcript).toEqual({ id: transcriptChunkId });
    });

    it("removes a deleted summary's chunks whatever the transcript's state, and keeps its other summaries", async () => {
      const sourceId = randomUUID();
      await dataSource
        .getRepository('SourceRecord')
        .insert({ id: sourceId, status: 'ready' });
      const generated = [summaryChunk('## Thema'), summaryChunk('## Alt')];
      await inTransaction((repo) =>
        repo.addSummaryChunks(sourceId, summaryId, generated),
      );
      await inTransaction((repo) =>
        repo.addSummaryChunks(sourceId, otherSummaryId, [
          summaryChunk('## Andere Vorlage', otherSummaryId),
        ]),
      );
      // A re-index that failed leaves the source failed with its chunks.
      await dataSource
        .getRepository('SourceRecord')
        .update({ id: sourceId }, { status: 'failed' });

      const removed = await inTransaction((repo) =>
        repo.removeSummaryChunks(sourceId, summaryId),
      );

      expect(new Set(removed)).toEqual(new Set(generated.map(({ id }) => id)));
      await expect(summaryContents(sourceId)).resolves.toEqual([
        '## Andere Vorlage',
      ]);
      await expect(
        inTransaction((repo) => repo.removeSummaryChunks(sourceId, summaryId)),
      ).resolves.toEqual([]);
    });

    it('replaces nothing on a transcript that is gone or not ready', async () => {
      const processingId = randomUUID();
      await dataSource
        .getRepository('SourceRecord')
        .insert({ id: processingId, status: 'processing' });

      for (const sourceId of [processingId, randomUUID()]) {
        await expect(
          inTransaction((repo) =>
            repo.replaceSummaryChunks(sourceId, summaryId, [
              summaryChunk('## Neu'),
            ]),
          ),
        ).resolves.toBeNull();
        await expect(summaryContents(sourceId)).resolves.toEqual([]);
      }
    });
  });
});
