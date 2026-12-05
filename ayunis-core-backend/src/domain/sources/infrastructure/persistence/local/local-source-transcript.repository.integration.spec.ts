import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { randomUUID, type UUID } from 'crypto';
import { DataSource, EntitySchema } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { TRANSCRIPT_SUMMARY_CHUNK_KIND } from 'src/domain/sources/application/util/transcript-chunks';
import { TextSourceContentChunk } from 'src/domain/sources/domain/source-content-chunk.entity';
import type { TranscriptSegment } from 'src/domain/transcriptions/domain/recording-transcript';
import { LocalSourceTranscriptRepository } from './local-source-transcript.repository';
import { SourceTranscriptSegmentRecord } from './schema/source-transcript-segment.record';

const sourceSchema = new EntitySchema<{
  id: string;
  status: string | null;
  storageKey: string | null;
}>({
  name: 'SourceRecord',
  tableName: 'sources',
  columns: {
    id: { type: String, primary: true },
    status: { type: String, nullable: true },
    storageKey: { type: String, nullable: true },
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
    const summaryChunk = (content: string) =>
      new TextSourceContentChunk({
        content,
        meta: { kind: TRANSCRIPT_SUMMARY_CHUNK_KIND },
      });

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

    it('adds a summary to a ready transcript once, so a retried job does not index it twice', async () => {
      const sourceId = randomUUID();
      await dataSource
        .getRepository('SourceRecord')
        .insert({ id: sourceId, status: 'ready' });

      await expect(
        inTransaction((repo) =>
          repo.addSummaryChunks(sourceId, [
            summaryChunk('## Thema'),
            summaryChunk('## Beschlüsse'),
          ]),
        ),
      ).resolves.toBe('added');
      await expect(
        inTransaction((repo) =>
          repo.addSummaryChunks(sourceId, [summaryChunk('## Anders')]),
        ),
      ).resolves.toBe('already_added');

      await expect(summaryContents(sourceId)).resolves.toEqual([
        '## Beschlüsse',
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
          repo.addSummaryChunks(sourceId, [summaryChunk('## Thema')]),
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
            repo.addSummaryChunks(sourceId, [summaryChunk('## Thema')]),
          ),
        ).resolves.toBe('source_gone');
        await expect(summaryContents(sourceId)).resolves.toEqual([]);
      }
    });

    it("replaces an edited summary's chunks and keeps the transcript chunks", async () => {
      const sourceId = randomUUID();
      await dataSource
        .getRepository('SourceRecord')
        .insert({ id: sourceId, status: 'ready' });
      const generated = [summaryChunk('## Thema'), summaryChunk('## Alt')];
      await inTransaction((repo) => repo.addSummaryChunks(sourceId, generated));
      const transcriptChunkId = randomUUID();
      await dataSource.query(
        `INSERT INTO "${schemaName}".source_content_chunks (id, content, meta, "sourceId")
         VALUES ($1, 'Speaker 1: Guten Morgen', '{"start": 0, "end": 2}', $2)`,
        [transcriptChunkId, sourceId],
      );

      const removed = await inTransaction((repo) =>
        repo.replaceSummaryChunks(sourceId, [summaryChunk('## Neu')]),
      );

      expect(new Set(removed)).toEqual(new Set(generated.map(({ id }) => id)));
      await expect(summaryContents(sourceId)).resolves.toEqual(['## Neu']);
      const [transcript]: { id: string }[] = await dataSource.query(
        `SELECT id FROM "${schemaName}".source_content_chunks WHERE id = $1`,
        [transcriptChunkId],
      );
      expect(transcript).toEqual({ id: transcriptChunkId });
    });

    it('replaces nothing on a transcript that is gone or not ready', async () => {
      const processingId = randomUUID();
      await dataSource
        .getRepository('SourceRecord')
        .insert({ id: processingId, status: 'processing' });

      for (const sourceId of [processingId, randomUUID()]) {
        await expect(
          inTransaction((repo) =>
            repo.replaceSummaryChunks(sourceId, [summaryChunk('## Neu')]),
          ),
        ).resolves.toBeNull();
        await expect(summaryContents(sourceId)).resolves.toEqual([]);
      }
    });
  });
  describe('uploaded audio', () => {
    const AUDIO_KEY = 'org/uploads/7f3c/Ratssitzung.mp3';

    async function storedKey(sourceId: string): Promise<string | null> {
      const [row]: { storageKey: string | null }[] = await dataSource.query(
        `SELECT "storageKey" FROM "${schemaName}".sources WHERE id = $1`,
        [sourceId],
      );
      return row.storageKey;
    }

    async function recording(
      status: string,
      storageKey: string | null = AUDIO_KEY,
    ): Promise<UUID> {
      const id = randomUUID();
      await dataSource
        .getRepository('SourceRecord')
        .insert({ id, status, storageKey });
      return id;
    }

    it.each(['ready', 'reindexing'])(
      'lets a %s recording forget its audio, once',
      async (status) => {
        const sourceId = await recording(status);

        await expect(
          inTransaction((repo) => repo.releaseAudio(sourceId, AUDIO_KEY)),
        ).resolves.toBe(true);
        await expect(storedKey(sourceId)).resolves.toBeNull();
        await expect(
          inTransaction((repo) => repo.releaseAudio(sourceId, AUDIO_KEY)),
        ).resolves.toBe(false);
      },
    );

    it.each(['processing', 'failed'])(
      'keeps the audio of a %s recording, which a retry or a new attempt still reads',
      async (status) => {
        const sourceId = await recording(status);

        await expect(
          inTransaction((repo) => repo.releaseAudio(sourceId, AUDIO_KEY)),
        ).resolves.toBe(false);
        await expect(storedKey(sourceId)).resolves.toBe(AUDIO_KEY);
      },
    );

    it('leaves a source alone that points at another file, and every other source', async () => {
      const replaced = await recording('ready', 'org/uploads/9a1b/Neu.mp3');
      const bystander = await recording('ready');
      const sourceId = await recording('ready');

      await expect(
        inTransaction((repo) => repo.releaseAudio(replaced, AUDIO_KEY)),
      ).resolves.toBe(false);
      await inTransaction((repo) => repo.releaseAudio(sourceId, AUDIO_KEY));

      await expect(storedKey(replaced)).resolves.toBe(
        'org/uploads/9a1b/Neu.mp3',
      );
      await expect(storedKey(bystander)).resolves.toBe(AUDIO_KEY);
      await expect(storedKey(sourceId)).resolves.toBeNull();
    });
  });
});
