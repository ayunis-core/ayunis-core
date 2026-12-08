import { randomUUID, type UUID } from 'crypto';
import { DataSource, EntitySchema, type EntityManager } from 'typeorm';
import type { TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { TextSourceContentChunk } from 'src/domain/sources/domain/source-content-chunk.entity';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';
import type { TextSource } from 'src/domain/sources/domain/sources/text-source.entity';
import { LocalSourceRepository } from './local-source.repository';
import { SourceContentChunkMapper } from './mappers/source-content-chunk.mapper';
import type { SourceMapper } from './mappers/source.mapper';
import { SourceContentChunkRecord } from './schema/source-content-chunk.record';
import { SourceRecord } from './schema/source.record';
import { TextSourceDetailsRecord } from './schema/text-source-details.record';

const timestamps = {
  createdAt: { type: 'timestamp', createDate: true },
  updatedAt: { type: 'timestamp', updateDate: true },
} as const;

const sourceSchema = new EntitySchema<SourceRecord>({
  name: 'SourceRecord',
  target: SourceRecord,
  tableName: 'sources',
  columns: {
    id: { type: 'uuid', primary: true },
    name: { type: 'varchar' },
    status: { type: 'varchar' },
    processingStartedAt: { type: 'timestamp', nullable: true },
  },
});

const detailsSchema = new EntitySchema<TextSourceDetailsRecord>({
  name: 'TextSourceDetailsRecord',
  target: TextSourceDetailsRecord,
  tableName: 'text_source_details_record',
  columns: {
    id: { type: 'uuid', primary: true },
    ...timestamps,
    text: { type: 'text' },
  },
  relations: {
    source: {
      type: 'one-to-one',
      target: 'SourceRecord',
      joinColumn: { name: 'sourceId' },
      onDelete: 'CASCADE',
    },
  },
});

const chunkSchema = new EntitySchema<SourceContentChunkRecord>({
  name: 'SourceContentChunkRecord',
  target: SourceContentChunkRecord,
  tableName: 'source_content_chunks',
  columns: {
    id: { type: 'uuid', primary: true },
    ...timestamps,
    content: { type: 'text' },
    meta: { type: 'jsonb' },
  },
  relations: {
    source: {
      type: 'many-to-one',
      target: 'TextSourceDetailsRecord',
      onDelete: 'CASCADE',
    },
  },
});

// One chunk row binds six values, so this many rows bind 76,584: the count
// behind production's "bind message has 11048 parameter formats but 0
// parameters" (76,584 mod 65,536 = 11,048).
const CHUNKS_OF_THE_FAILED_DOCUMENT = 12_764;

describe('Storing the content of a document with very many chunks', () => {
  let db: DataSource;
  let schema: string;
  let repository: LocalSourceRepository;

  // Hands the repository the manager it writes through, as the transaction
  // host does: the connection's own, or one bound to an open transaction.
  function repositoryWritingThrough(manager: EntityManager) {
    const chunkMapper = new SourceContentChunkMapper();
    const mapper = {
      toTextSourceRecord: (
        source: TextSource,
        content: { text: string; chunks: TextSourceContentChunk[] },
      ) => {
        const details = db.getRepository(TextSourceDetailsRecord).create({
          id: randomUUID(),
          text: content.text,
          source: { id: source.id },
        });
        return {
          details,
          contentChunks: content.chunks.map((chunk) =>
            chunkMapper.toRecord(details, chunk),
          ),
        };
      },
    } as unknown as SourceMapper;
    return new LocalSourceRepository(
      db.getRepository(SourceRecord),
      mapper,
      chunkMapper,
      {
        tx: manager,
        withTransaction: (work: () => Promise<unknown>) => work(),
      } as unknown as TransactionHost<TransactionalAdapterTypeOrm>,
    );
  }

  function chunksOfRows(count: number): TextSourceContentChunk[] {
    return Array.from(
      { length: count },
      (_, row) =>
        new TextSourceContentChunk({ content: `row ${row}`, meta: { row } }),
    );
  }

  beforeAll(async () => {
    schema = `content_chunks_${randomUUID().replaceAll('-', '')}`;
    db = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      schema,
      entities: [sourceSchema, detailsSchema, chunkSchema],
      migrations: [],
      migrationsRun: false,
      logging: false,
    });
    await db.initialize();
    const runner = db.createQueryRunner();
    await runner.createSchema(schema, true);
    await runner.release();
    await db.synchronize();
    repository = repositoryWritingThrough(db.manager);
  }, 30_000);

  afterAll(async () => {
    if (!db?.isInitialized) return;
    const runner = db.createQueryRunner();
    await runner.dropSchema(schema, true, true);
    await runner.release();
    await db.destroy();
  }, 30_000);

  it('stores every chunk of a document that needs more bound values than one statement carries', async () => {
    const id: UUID = randomUUID();
    await db.getRepository(SourceRecord).insert({
      id,
      name: 'large.csv',
      status: SourceStatus.PROCESSING,
    });
    const chunks = chunksOfRows(CHUNKS_OF_THE_FAILED_DOCUMENT);

    const stored = await repository.saveProcessingTextSourceContent(
      { id, name: 'large.csv' } as TextSource,
      { text: 'all rows', chunks },
    );

    expect(stored).toBe(true);
    await expect(
      db.getRepository(SourceContentChunkRecord).countBy({
        source: { source: { id } },
      }),
    ).resolves.toBe(CHUNKS_OF_THE_FAILED_DOCUMENT);
  }, 60_000);

  it('leaves nothing of a document stored when a later batch of its chunks fails', async () => {
    const id: UUID = randomUUID();
    await db.getRepository(SourceRecord).insert({
      id,
      name: 'before.csv',
      status: SourceStatus.PROCESSING,
      processingStartedAt: null,
    });
    const chunks = chunksOfRows(2_500);
    // The column is NOT NULL, so the second batch of 1,000 rows is rejected
    // after the first one was written.
    chunks[1_500].content = null as unknown as string;

    await expect(
      db.transaction((manager) =>
        repositoryWritingThrough(manager).saveProcessingTextSourceContent(
          { id, name: 'after.csv' } as TextSource,
          { text: 'all rows', chunks },
        ),
      ),
    ).rejects.toThrow(/null value in column "content"/);

    await expect(
      db.getRepository(SourceContentChunkRecord).countBy({
        source: { source: { id } },
      }),
    ).resolves.toBe(0);
    await expect(
      db.getRepository(TextSourceDetailsRecord).countBy({ source: { id } }),
    ).resolves.toBe(0);
    await expect(
      db.getRepository(SourceRecord).findOneByOrFail({ id }),
    ).resolves.toMatchObject({
      name: 'before.csv',
      status: SourceStatus.PROCESSING,
      processingStartedAt: null,
    });
  }, 60_000);
});
