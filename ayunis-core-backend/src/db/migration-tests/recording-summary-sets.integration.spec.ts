import { randomUUID, type UUID } from 'crypto';
import { DataSource, EntitySchema, type QueryRunner } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { AddRecordingSummaries1794455121468 } from 'src/db/migrations/1794455121468-AddRecordingSummaries';
import { AllowSeveralRecordingSummaries1797372565054 } from 'src/db/migrations/1797372565054-AllowSeveralRecordingSummaries';
import { BackfillRecordingSummarySets1797372565055 } from 'src/db/migrations/1797372565055-BackfillRecordingSummarySets';
import { AddTemplateToRecordingSummaries1797380364674 } from 'src/db/migrations/1797380364674-AddTemplateToRecordingSummaries';
import { TextSourceContentChunk } from 'src/domain/sources/domain/source-content-chunk.entity';
import { TRANSCRIPT_SUMMARY_CHUNK_KIND } from 'src/domain/sources/domain/transcript-chunk-position';
import { LocalSourceTranscriptRepository } from 'src/domain/sources/infrastructure/persistence/local/local-source-transcript.repository';
import { SourceTranscriptSegmentRecord } from 'src/domain/sources/infrastructure/persistence/local/schema/source-transcript-segment.record';

// The transcript repository runs raw queries through its entity's manager.
const segmentSchema = new EntitySchema<{ id: string }>({
  name: 'SourceTranscriptSegmentRecord',
  target: SourceTranscriptSegmentRecord,
  tableName: 'source_transcript_segments',
  columns: { id: { type: String, primary: true } },
});

// The tables the summaries migrations reference, reduced to what they need.
const PRE_MIGRATION_TABLES = [
  `CREATE TABLE "users" ("id" varchar PRIMARY KEY)`,
  `CREATE TABLE "models" ("id" varchar PRIMARY KEY)`,
  `CREATE TABLE "recordings" ("id" varchar PRIMARY KEY)`,
  `CREATE TABLE "recording_templates" ("id" varchar PRIMARY KEY)`,
  `CREATE TABLE "sources" ("id" varchar PRIMARY KEY, "status" varchar NOT NULL, "recordingId" varchar UNIQUE REFERENCES "recordings"("id") ON DELETE CASCADE)`,
  `CREATE TABLE "source_content_chunks" ("id" varchar PRIMARY KEY, "sourceId" varchar REFERENCES "sources"("id") ON DELETE CASCADE, "content" varchar NOT NULL, "meta" jsonb NOT NULL)`,
];

/** Keeps the migrations' public-qualified enum types inside the test schema. */
function inSchema(runner: QueryRunner, schema: string): QueryRunner {
  return new Proxy(runner, {
    get(target, property, receiver) {
      if (property !== 'query') return Reflect.get(target, property, receiver);
      return (sql: string, parameters?: unknown[]) =>
        target.query(sql.replaceAll('"public".', `"${schema}".`), parameters);
    },
  });
}

interface MigratedRecording {
  audioId: UUID;
  summaryId: UUID;
  summaryChunkIds: UUID[];
  transcriptChunkId: UUID;
}

describe('Several summaries per recording migration', () => {
  let db: DataSource;
  let runner: QueryRunner;
  let schema: string;

  beforeAll(async () => {
    db = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      entities: [segmentSchema],
      migrations: [],
      migrationsRun: false,
      synchronize: false,
      logging: false,
    });
    await db.initialize();
  }, 30_000);

  beforeEach(async () => {
    schema = `ayc2582_${randomUUID().replaceAll('-', '')}`;
    runner = db.createQueryRunner();
    await runner.connect();
    await runner.createSchema(schema, true);
    await runner.query(`SET search_path TO "${schema}"`);
    for (const statement of PRE_MIGRATION_TABLES) await runner.query(statement);
    await new AddRecordingSummaries1794455121468().up(inSchema(runner, schema));
  }, 30_000);

  afterEach(async () => {
    if (runner.isTransactionActive) await runner.rollbackTransaction();
    await runner.query('SET search_path TO public');
    await runner.dropSchema(schema, true, true);
    await runner.release();
  }, 30_000);

  afterAll(async () => {
    if (db?.isInitialized) await db.destroy();
  });

  async function migrate(): Promise<void> {
    await runner.startTransaction();
    await new AllowSeveralRecordingSummaries1797372565054().up(
      inSchema(runner, schema),
    );
    await new BackfillRecordingSummarySets1797372565055().up(runner);
    await new AddTemplateToRecordingSummaries1797380364674().up(runner);
    await runner.commitTransaction();
  }

  async function insertChunk(
    sourceId: UUID,
    content: string,
    meta: object,
  ): Promise<UUID> {
    const id = randomUUID();
    await runner.query(
      `INSERT INTO "source_content_chunks" ("id", "sourceId", "content", "meta") VALUES ($1, $2, $3, $4)`,
      [id, sourceId, content, JSON.stringify(meta)],
    );
    return id;
  }

  /** A recording with its one summary as it was before the migration, generated and indexed. */
  async function recordingWithSummary(
    name: string,
  ): Promise<MigratedRecording> {
    const recordingId = randomUUID();
    const audioId = randomUUID();
    const summaryId = randomUUID();
    await runner.query(`INSERT INTO "recordings" ("id") VALUES ($1)`, [
      recordingId,
    ]);
    await runner.query(
      `INSERT INTO "sources" ("id", "status", "recordingId") VALUES ($1, 'ready', $2)`,
      [audioId, recordingId],
    );
    await runner.query(
      `INSERT INTO "recording_summaries" ("id", "recordingId", "runId", "status", "content")
       VALUES ($1, $2, $3, 'ready', $4)`,
      [summaryId, recordingId, randomUUID(), `## Thema\n\n${name}`],
    );
    const summaryChunkIds = [
      await insertChunk(audioId, `## Thema ${name}`, { kind: 'summary' }),
      await insertChunk(audioId, `## Beschlüsse ${name}`, { kind: 'summary' }),
    ];
    const transcriptChunkId = await insertChunk(
      audioId,
      'Speaker 1: Guten Morgen',
      { start: 0, end: 2 },
    );
    return { audioId, summaryId, summaryChunkIds, transcriptChunkId };
  }

  async function chunkMeta(ids: UUID[]): Promise<Record<string, unknown>[]> {
    const rows: { id: UUID; meta: Record<string, unknown> }[] =
      await runner.query(
        `SELECT "id", "meta" FROM "source_content_chunks" WHERE "id" = ANY($1)`,
        [ids],
      );
    return ids.map((id) => rows.find((row) => row.id === id)?.meta ?? {});
  }

  function transcripts(): LocalSourceTranscriptRepository {
    return new LocalSourceTranscriptRepository(
      db.getRepository(SourceTranscriptSegmentRecord),
      { tx: runner.manager } as never,
    );
  }

  it('makes every existing summary the built-in set created with its recording, labelled as the built-in template, and stamps its chunks with its id, leaving other chunks alone', async () => {
    const council = await recordingWithSummary('Gemeinderat');
    const committee = await recordingWithSummary('Bauausschuss');
    const documentId = randomUUID();
    await runner.query(
      `INSERT INTO "sources" ("id", "status") VALUES ($1, 'ready')`,
      [documentId],
    );
    const documentChunkId = await insertChunk(documentId, 'Satzung', {});

    await migrate();

    const summaries: Record<string, unknown>[] = await runner.query(
      `SELECT "id", "builtInTemplate", "templateId", "templateName", "createdWithRecording", "status", "content"
       FROM "recording_summaries" ORDER BY "content"`,
    );
    expect(summaries).toEqual([
      {
        id: committee.summaryId,
        builtInTemplate: true,
        templateId: null,
        templateName: null,
        createdWithRecording: true,
        status: 'ready',
        content: '## Thema\n\nBauausschuss',
      },
      {
        id: council.summaryId,
        builtInTemplate: true,
        templateId: null,
        templateName: null,
        createdWithRecording: true,
        status: 'ready',
        content: '## Thema\n\nGemeinderat',
      },
    ]);
    for (const { summaryId, summaryChunkIds, transcriptChunkId } of [
      council,
      committee,
    ]) {
      await expect(chunkMeta(summaryChunkIds)).resolves.toEqual([
        { kind: TRANSCRIPT_SUMMARY_CHUNK_KIND, summaryId },
        { kind: TRANSCRIPT_SUMMARY_CHUNK_KIND, summaryId },
      ]);
      await expect(chunkMeta([transcriptChunkId])).resolves.toEqual([
        { start: 0, end: 2 },
      ]);
    }
    await expect(chunkMeta([documentChunkId])).resolves.toEqual([{}]);
  });

  it("keeps an existing summary's chunks as that summary's search entries: found with its position, never indexed twice, and replaced as a whole when it is edited", async () => {
    const { audioId, summaryId, summaryChunkIds, transcriptChunkId } =
      await recordingWithSummary('Gemeinderat');

    await migrate();

    const [stamped] = await runner.query(
      `SELECT "id", "content", "meta" FROM "source_content_chunks" WHERE "id" = $1`,
      [summaryChunkIds[0]],
    );
    expect(new TextSourceContentChunk(stamped).transcriptPosition()).toEqual({
      kind: TRANSCRIPT_SUMMARY_CHUNK_KIND,
      summaryId,
    });
    await expect(
      transcripts().addSummaryChunks(audioId, summaryId, []),
    ).resolves.toBe('already_added');
    const removed = await transcripts().replaceSummaryChunks(
      audioId,
      summaryId,
      [],
    );
    expect(new Set(removed)).toEqual(new Set(summaryChunkIds));
    const left: { id: UUID }[] = await runner.query(
      `SELECT "id" FROM "source_content_chunks" WHERE "sourceId" = $1`,
      [audioId],
    );
    expect(left).toEqual([{ id: transcriptChunkId }]);
  });

  it('changes nothing when the backfill runs again', async () => {
    const { summaryChunkIds } = await recordingWithSummary('Gemeinderat');
    await migrate();
    const once = await chunkMeta(summaryChunkIds);

    await runner.startTransaction();
    await new BackfillRecordingSummarySets1797372565055().up(runner);
    await runner.commitTransaction();

    await expect(chunkMeta(summaryChunkIds)).resolves.toEqual(once);
  });
});
