import { randomUUID } from 'crypto';
import type { UUID } from 'crypto';
import { DataSource, EntitySchema } from 'typeorm';
import type { QueryRunner } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { ParentChildIndexerRepository } from './parent-child-index.repository';
import { ParentChildIndexerMapper } from './infrastructure/persistence/mappers/parent-child-indexer.mapper';
import { ParentChunk } from './domain/parent-chunk.entity';
import { ChildChunk } from './domain/child-chunk.entity';
import { ParentChunkRecord } from './infrastructure/persistence/schema/parent-chunk.record';
import { ChildChunkRecord } from './infrastructure/persistence/schema/child-chunk.record';
import { IndexEntry } from 'src/domain/rag/indexers/domain/index-entry.entity';
import { IngestBulkContentUseCase } from './application/use-cases/ingest-bulk-content/ingest-bulk-content.use-case';
import { IngestBulkContentCommand } from './application/use-cases/ingest-bulk-content/ingest-bulk-content.command';

// Jest compiles each file on its own, so the records' decorators carry no
// column types here; these describe the same tables for the test connection.
const parentChunkSchema = new EntitySchema<ParentChunkRecord>({
  name: 'ParentChunkRecord',
  target: ParentChunkRecord,
  tableName: 'parent_chunks',
  columns: {
    id: { type: String, primary: true },
    createdAt: { type: 'timestamp', createDate: true },
    updatedAt: { type: 'timestamp', updateDate: true },
    relatedDocumentId: { type: String },
    relatedChunkId: { type: String },
    content: { type: String },
  },
  relations: {
    children: {
      type: 'one-to-many',
      target: 'ChildChunkRecord',
      inverseSide: 'parent',
    },
  },
});

const childChunkSchema = new EntitySchema<ChildChunkRecord>({
  name: 'ChildChunkRecord',
  target: ChildChunkRecord,
  tableName: 'child_chunks',
  columns: {
    id: { type: String, primary: true },
    createdAt: { type: 'timestamp', createDate: true },
    updatedAt: { type: 'timestamp', updateDate: true },
    parentId: { type: String },
    relatedDocumentId: { type: String, nullable: true },
    embedding1024: { name: 'embedding_1024', type: 'vector', nullable: true },
    embedding1536: { name: 'embedding_1536', type: 'vector', nullable: true },
    embedding2560: { name: 'embedding_2560', type: 'vector', nullable: true },
    embedding2048: { name: 'embedding_2048', type: 'vector', nullable: true },
  },
  relations: {
    parent: {
      type: 'many-to-one',
      target: 'ParentChunkRecord',
      inverseSide: 'children',
      joinColumn: { name: 'parentId' },
    },
  },
});

const DOCUMENT_ID = randomUUID();

function vector(dimensions: number, seed: number): number[] {
  return Array.from({ length: dimensions }, (_, i) => ((seed + i) % 97) / 100);
}

// A unit vector at the given angle from the query vector, whose cosine
// distance to it is therefore 1 - cos(angle).
function angled(angle: number, dimensions = 1024): number[] {
  const embedding = new Array<number>(dimensions).fill(0);
  embedding[0] = Math.cos(angle);
  embedding[1] = Math.sin(angle);
  return embedding;
}

function searchable(
  relatedDocumentId: UUID,
  content: string,
  angles: number[],
  dimensions?: number,
): ParentChunk {
  const parentId = randomUUID();
  return new ParentChunk({
    id: parentId,
    relatedDocumentId,
    relatedChunkId: randomUUID(),
    content,
    children: angles.map(
      (angle) =>
        new ChildChunk({ parentId, embedding: angled(angle, dimensions) }),
    ),
  });
}

function parent(index: number, children: number, id?: UUID): ParentChunk {
  const parentId = id ?? randomUUID();
  return new ParentChunk({
    id: parentId,
    relatedDocumentId: DOCUMENT_ID,
    relatedChunkId: randomUUID(),
    content: `Abschnitt ${index} der Niederschrift`,
    children: Array.from(
      { length: children },
      (_, child) =>
        new ChildChunk({ parentId, embedding: vector(1024, index + child) }),
    ),
  });
}

describe('ParentChildIndexerRepository against Postgres', () => {
  const schema = `ayc1814_${randomUUID().replaceAll('-', '')}`;
  let db: DataSource;
  let runner: QueryRunner;
  let repository: ParentChildIndexerRepository;
  let statements: string[];
  let selects: { sql: string; parameters: unknown[] }[];

  const count = async (table: string): Promise<number> => {
    const rows: { count: string }[] = await runner.query(
      `SELECT count(*) FROM ${table}`,
    );
    return Number(rows[0].count);
  };

  beforeAll(async () => {
    db = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      entities: [parentChunkSchema, childChunkSchema],
      migrations: [],
      migrationsRun: false,
      logging: false,
    });
    await db.initialize();
    runner = db.createQueryRunner();
    await runner.connect();
    await runner.query('CREATE EXTENSION IF NOT EXISTS vector');
    await runner.createSchema(schema, true);
    await runner.query(`SET search_path TO "${schema}", public`);
    await runner.query(`CREATE TABLE parent_chunks (
      id uuid PRIMARY KEY,
      "createdAt" timestamp NOT NULL DEFAULT now(),
      "updatedAt" timestamp NOT NULL DEFAULT now(),
      "relatedDocumentId" uuid NOT NULL,
      "relatedChunkId" uuid NOT NULL,
      content text NOT NULL)`);
    await runner.query(`CREATE TABLE child_chunks (
      id uuid PRIMARY KEY,
      "createdAt" timestamp NOT NULL DEFAULT now(),
      "updatedAt" timestamp NOT NULL DEFAULT now(),
      "parentId" uuid NOT NULL REFERENCES parent_chunks(id) ON DELETE CASCADE,
      "relatedDocumentId" character varying,
      embedding_1024 vector(1024),
      embedding_1536 vector(1536),
      embedding_2560 vector(2560),
      embedding_2048 vector)`);
    // As created by the migration AddHnswIndexesToChildChunks.
    await runner.query(`CREATE INDEX "IDX_child_chunks_embedding_1024_hnsw"
      ON child_chunks USING hnsw ((embedding_1024::halfvec(1024)) halfvec_cosine_ops)
      WHERE embedding_1024 IS NOT NULL`);
    // As created by the migration Add2048EmbeddingDimension.
    await runner.query(`CREATE INDEX "IDX_child_chunks_embedding_2048_hnsw"
      ON child_chunks USING hnsw ((embedding_2048::halfvec(2048)) halfvec_cosine_ops)
      WHERE embedding_2048 IS NOT NULL`);
    repository = new ParentChildIndexerRepository(
      {} as never,
      new ParentChildIndexerMapper(),
      { tx: runner.manager } as never,
    );
  }, 120_000);

  beforeEach(async () => {
    await runner.query('TRUNCATE parent_chunks CASCADE');
    statements = [];
    selects = [];
    const query = runner.query.bind(runner);
    jest.spyOn(runner, 'query').mockImplementation((sql, ...rest) => {
      const kind = String(sql).trimStart().split(' ')[0].toUpperCase();
      statements.push(kind);
      if (kind === 'SELECT') {
        selects.push({ sql, parameters: rest[0] as unknown[] });
      }
      return query(sql, ...rest);
    });
  });

  afterEach(() => jest.restoreAllMocks());

  afterAll(async () => {
    await runner.query('SET search_path TO public');
    await runner.dropSchema(schema, true, true);
    await runner.release();
    await db.destroy();
  });

  it('writes every chunk and vector of a large document with inserts only', async () => {
    const parents = Array.from({ length: 1100 }, (_, i) => parent(i, 2));

    await repository.saveMany(parents);

    const written = statements.filter((kind) => kind !== 'SELECT').join(' ');
    expect(statements).not.toContain('SELECT');
    expect(statements.filter((kind) => kind === 'INSERT')).toHaveLength(8);
    expect(written).toMatch(/^START( INSERT){8} COMMIT$/);
    expect(await count('parent_chunks')).toBe(1100);
    expect(await count('child_chunks')).toBe(2200);
    const [stored]: { content: string; children: string; first: string }[] =
      await runner.query(
        `SELECT p.content, count(c.id) AS children,
                min(c.embedding_1024::text) AS first
         FROM parent_chunks p JOIN child_chunks c ON c."parentId" = p.id
         WHERE p.id = $1 GROUP BY p.id`,
        [parents[7].id],
      );
    expect(stored.content).toBe('Abschnitt 7 der Niederschrift');
    expect(Number(stored.children)).toBe(2);
    expect(JSON.parse(stored.first).slice(0, 3)).toEqual(
      vector(1024, 7).slice(0, 3),
    );
  }, 60_000);

  it('stores a vector in the column of its dimension', async () => {
    const parentId = randomUUID();
    await repository.saveMany([
      new ParentChunk({
        id: parentId,
        relatedDocumentId: DOCUMENT_ID,
        relatedChunkId: randomUUID(),
        content: 'Satzung',
        children: [new ChildChunk({ parentId, embedding: vector(1536, 3) })],
      }),
    ]);

    const [row]: { small: string | null; large: string | null }[] =
      await runner.query(
        `SELECT embedding_1024::text AS small, embedding_1536::text AS large
         FROM child_chunks WHERE "parentId" = $1`,
        [parentId],
      );
    expect(row.small).toBeNull();
    expect(JSON.parse(row.large ?? '[]')).toHaveLength(1536);
  });

  it('leaves nothing of a document behind when a later batch fails', async () => {
    const existing = parent(0, 1);
    await repository.saveMany([existing]);
    const parents = Array.from({ length: 600 }, (_, i) => parent(i + 1, 1));
    parents.push(parent(601, 1, existing.id));

    await expect(repository.saveMany(parents)).rejects.toThrow();

    expect(await count('parent_chunks')).toBe(1);
    expect(await count('child_chunks')).toBe(1);
  }, 60_000);

  it('ranks only chunks of the given documents, each parent by its closest child', async () => {
    const statute = randomUUID();
    const minutes = randomUUID();
    const fees = searchable(statute, 'Gebührensatzung', [0.1, 0.2, 1.2]);
    const opening = searchable(statute, 'Öffnungszeiten', [0.3]);
    const parking = searchable(statute, 'Parkordnung', [1.4]);
    const outside = searchable(minutes, 'Niederschrift', [0]);
    await repository.saveMany([fees, opening, parking, outside]);

    const results = await repository.findByDocumentIds(angled(0), [statute], 3);

    expect(
      results.map(({ parentChunk, distance }) => [
        parentChunk.content,
        Number(distance.toFixed(6)),
      ]),
    ).toEqual([
      ['Gebührensatzung', Number((1 - Math.cos(0.1)).toFixed(6))],
      ['Öffnungszeiten', Number((1 - Math.cos(0.3)).toFixed(6))],
    ]);
    expect(results[0].parentChunk.children).toHaveLength(2);
  });

  it('finds as many matches as asked through the HNSW index when the nearest chunks belong to other documents, at exact distances', async () => {
    const statute = randomUUID();
    const minutes = randomUUID();
    // halfvec rounds this query vector's components by about 7e-5, which
    // would move the distances below by about 1e-4.
    const query = 0.8;
    const angles = [1.8, 1.9, 2.0, 2.1, 2.2];
    const crowd = Array.from({ length: 300 }, (_, i) => query + 0.001 * i);
    const nearer = searchable(minutes, 'Niederschrift', crowd);
    const scoped = angles.map((angle) =>
      searchable(statute, `Satzung ${angle}`, [angle]),
    );
    await repository.saveMany([nearer, ...scoped]);
    await runner.query('ANALYZE child_chunks');
    // The table has no relatedDocumentId index, so a sequential scan is the
    // only other plan.
    await runner.query('SET enable_seqscan = off');

    try {
      const results = await repository.findByDocumentIds(
        angled(query),
        [statute],
        5,
      );

      expect(results.map(({ parentChunk }) => parentChunk.content)).toEqual(
        angles.map((angle) => `Satzung ${angle}`),
      );
      results.forEach(({ distance }, i) =>
        expect(distance).toBeCloseTo(1 - Math.cos(angles[i] - query), 6),
      );
      const search = selects[selects.length - 1];
      const plan: { 'QUERY PLAN': string }[] = await runner.query(
        `EXPLAIN (COSTS OFF) ${search.sql}`,
        search.parameters,
      );
      expect(plan.map((line) => line['QUERY PLAN']).join('\n')).toContain(
        'Index Scan using "IDX_child_chunks_embedding_1024_hnsw"',
      );
    } finally {
      await runner.query('RESET enable_seqscan');
    }
  });

  it('stores a 2048-dimension vector in its own column and finds it through its HNSW index', async () => {
    const statute = randomUUID();
    const angles = [0.1, 0.5, 1.2];
    await repository.saveMany(
      angles.map((angle) =>
        searchable(statute, `Satzung ${angle}`, [angle], 2048),
      ),
    );
    const columns: { filled: string }[] = await runner.query(
      `SELECT concat_ws(',',
         CASE WHEN embedding_1024 IS NOT NULL THEN '1024' END,
         CASE WHEN embedding_1536 IS NOT NULL THEN '1536' END,
         CASE WHEN embedding_2048 IS NOT NULL THEN '2048' END,
         CASE WHEN embedding_2560 IS NOT NULL THEN '2560' END) AS filled
       FROM child_chunks`,
    );
    expect(columns.map((row) => row.filled)).toEqual(['2048', '2048', '2048']);
    await runner.query('ANALYZE child_chunks');
    await runner.query('SET enable_seqscan = off');

    try {
      const results = await repository.findByDocumentIds(
        angled(0, 2048),
        [statute],
        2,
      );

      expect(results.map(({ parentChunk }) => parentChunk.content)).toEqual([
        'Satzung 0.1',
        'Satzung 0.5',
      ]);
      expect(results[0].distance).toBeCloseTo(1 - Math.cos(0.1), 6);
      const search = selects[selects.length - 1];
      const plan: { 'QUERY PLAN': string }[] = await runner.query(
        `EXPLAIN (COSTS OFF) ${search.sql}`,
        search.parameters,
      );
      expect(plan.map((line) => line['QUERY PLAN']).join('\n')).toContain(
        'Index Scan using "IDX_child_chunks_embedding_2048_hnsw"',
      );
    } finally {
      await runner.query('RESET enable_seqscan');
    }
  });

  it('writes nothing and opens no transaction for an empty list', async () => {
    await repository.saveMany([]);

    expect(statements).toEqual([]);
  });

  it("deletes only the given chunks' entries of a document, with their vectors", async () => {
    const [summary, transcript] = [parent(0, 2), parent(1, 2)];
    const otherDocument = searchable(randomUUID(), 'Satzung', [0]);
    await repository.saveMany([summary, transcript, otherDocument]);

    await repository.delete(DOCUMENT_ID, [summary.relatedChunkId]);

    const remaining: { relatedChunkId: string }[] = await runner.query(
      'SELECT "relatedChunkId" FROM parent_chunks',
    );
    expect(new Set(remaining.map((row) => row.relatedChunkId))).toEqual(
      new Set([transcript.relatedChunkId, otherDocument.relatedChunkId]),
    );
    expect(await count('child_chunks')).toBe(3);

    await repository.delete(DOCUMENT_ID, []);
    expect(await count('parent_chunks')).toBe(2);
  });

  describe('ingesting a document in several slices', () => {
    const CHUNKS = 2100;

    function ingestion(failAtRequest?: number): Promise<UUID> {
      let requests = 0;
      const embedder = {
        childTexts: (content: string) => [content],
        embed: async (texts: string[]) => {
          if (++requests === failAtRequest) throw new Error('provider timeout');
          return texts.map((_, index) => vector(1024, index));
        },
      };
      const permittedModel = { execute: async () => ({ model: { id: '1' } }) };
      return new IngestBulkContentUseCase(
        repository,
        embedder as never,
        permittedModel as never,
      ).execute(
        new IngestBulkContentCommand({
          orgId: randomUUID(),
          entries: Array.from({ length: CHUNKS }, (_, index) => ({
            indexEntry: new IndexEntry({
              relatedDocumentId: DOCUMENT_ID,
              relatedChunkId: randomUUID(),
            }),
            content: `Abschnitt ${index}`,
          })),
        }),
      );
    }

    it('holds the document exactly once after a failed attempt is deleted and repeated', async () => {
      await expect(ingestion(2)).rejects.toThrow('provider timeout');
      expect(await count('parent_chunks')).toBe(2048);

      await repository.delete(DOCUMENT_ID);
      expect(await count('child_chunks')).toBe(0);
      await ingestion();

      const [stored]: { chunks: string; contents: string }[] =
        await runner.query(
          `SELECT count(*) AS chunks, count(DISTINCT content) AS contents
           FROM parent_chunks`,
        );
      expect(stored).toEqual({
        chunks: String(CHUNKS),
        contents: String(CHUNKS),
      });
      expect(await count('child_chunks')).toBe(CHUNKS);
    }, 60_000);

    it('keeps the previous entries when a re-indexing transaction fails after its first slice', async () => {
      const previous = parent(0, 1);
      await repository.saveMany([previous]);

      await runner.startTransaction();
      await repository.delete(DOCUMENT_ID);
      await expect(ingestion(2)).rejects.toThrow('provider timeout');
      expect(await count('parent_chunks')).toBe(2048);
      await runner.rollbackTransaction();

      const remaining: { id: string }[] = await runner.query(
        'SELECT id FROM parent_chunks',
      );
      expect(remaining).toEqual([{ id: previous.id }]);
    }, 60_000);
  });
});
