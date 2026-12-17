import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { randomUUID, type UUID } from 'crypto';
import { DataSource, EntitySchema } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import type { IngestBulkContentCommand } from 'src/domain/rag/indexers/application/use-cases/ingest-bulk-content/ingest-bulk-content.command';
import type { IngestBulkContentUseCase } from 'src/domain/rag/indexers/application/use-cases/ingest-bulk-content/ingest-bulk-content.use-case';
import type { DeleteContentCommand } from 'src/domain/rag/indexers/application/use-cases/delete-content/delete-content.command';
import type { DeleteContentUseCase } from 'src/domain/rag/indexers/application/use-cases/delete-content/delete-content.use-case';
import type { SplitTextUseCase } from 'src/domain/rag/splitters/application/use-cases/split-text/split-text.use-case';
import {
  SplitResult,
  TextChunk,
} from 'src/domain/rag/splitters/domain/split-result.entity';
import type { RecordingSpeakerNameRepository } from 'src/domain/recordings/application/ports/recording-speaker-name.repository.port';
import type { RecordingAccessService } from 'src/domain/recordings/application/services/recording-access.service';
import type {
  RecordingSummaryWriter,
  WrittenRecordingSummary,
} from 'src/domain/recordings/application/services/recording-summary-writer.service';
import { GenerateRecordingSummaryCommand } from 'src/domain/recordings/application/use-cases/generate-recording-summary/generate-recording-summary.command';
import { GenerateRecordingSummaryUseCase } from 'src/domain/recordings/application/use-cases/generate-recording-summary/generate-recording-summary.use-case';
import { LocalRecordingRepository } from 'src/domain/recordings/infrastructure/persistence/local/local-recording.repository';
import { LocalRecordingSummaryRepository } from 'src/domain/recordings/infrastructure/persistence/local/local-recording-summary.repository';
import { RecordingMapper } from 'src/domain/recordings/infrastructure/persistence/local/mappers/recording.mapper';
import { RecordingSummaryMapper } from 'src/domain/recordings/infrastructure/persistence/local/mappers/recording-summary.mapper';
import { RecordingRecord } from 'src/domain/recordings/infrastructure/persistence/local/schema/recording.record';
import { RecordingSummaryRecord } from 'src/domain/recordings/infrastructure/persistence/local/schema/recording-summary.record';
import { TranscriptSummaryIndexer } from 'src/domain/sources/application/services/transcript-summary-indexer.service';
import { DeleteTranscriptSummaryUseCase } from 'src/domain/sources/application/use-cases/delete-transcript-summary/delete-transcript-summary.use-case';
import { IndexTranscriptSummaryUseCase } from 'src/domain/sources/application/use-cases/index-transcript-summary/index-transcript-summary.use-case';
import { LocalSourceTranscriptRepository } from 'src/domain/sources/infrastructure/persistence/local/local-source-transcript.repository';
import { SourceRecord } from 'src/domain/sources/infrastructure/persistence/local/schema/source.record';
import { SourceTranscriptSegmentRecord } from 'src/domain/sources/infrastructure/persistence/local/schema/source-transcript-segment.record';
import { createMockSourceReindexRepository } from 'src/domain/sources/testing/source.fixtures';
import { DeleteRecordingSummaryCommand } from './delete-recording-summary.command';
import { DeleteRecordingSummaryUseCase } from './delete-recording-summary.use-case';

// ts-jest drops the column types of some records, so the tables are declared
// explicitly.
const timestamps = {
  createdAt: { type: 'timestamp', createDate: true },
  updatedAt: { type: 'timestamp', updateDate: true },
} as const;
const schemas = [
  new EntitySchema<RecordingRecord>({
    name: 'RecordingRecord',
    target: RecordingRecord,
    tableName: 'recordings',
    columns: {
      id: { type: String, primary: true },
      ...timestamps,
      name: { type: String },
      namePending: { type: Boolean },
      orgId: { type: String },
      userId: { type: String, nullable: true },
      workspaceId: { type: String, nullable: true },
      teamId: { type: String, nullable: true },
      isOrgOwned: { type: Boolean },
      createdByUserId: { type: String, nullable: true },
    },
  }),
  new EntitySchema<RecordingSummaryRecord>({
    name: 'RecordingSummaryRecord',
    target: RecordingSummaryRecord,
    tableName: 'recording_summaries',
    columns: {
      id: { type: String, primary: true },
      ...timestamps,
      recordingId: { type: String },
      builtInTemplate: { type: Boolean },
      createdWithRecording: { type: Boolean },
      runId: { type: 'uuid' },
      status: { type: String },
      triggeredByUserId: { type: String, nullable: true },
      content: { type: 'text', nullable: true },
      modelId: { type: String, nullable: true },
      modelName: { type: String, nullable: true },
      generatedAt: { type: 'timestamp', nullable: true },
      failure: { type: String, nullable: true },
    },
  }),
  new EntitySchema<SourceRecord>({
    name: 'SourceRecord',
    target: SourceRecord,
    tableName: 'sources',
    columns: {
      id: { type: String, primary: true },
      name: { type: String },
      status: { type: String },
      storageKey: { type: String, nullable: true },
      processingErrorCode: { type: String, nullable: true },
      recordingId: { type: String, nullable: true },
    },
  }),
  new EntitySchema<SourceTranscriptSegmentRecord>({
    name: 'SourceTranscriptSegmentRecord',
    target: SourceTranscriptSegmentRecord,
    tableName: 'source_transcript_segments',
    columns: { id: { type: String, primary: true } },
  }),
];

// The tables as the migrations leave them, reduced to what the paths touch.
// The index entries stand in for the parent-child index, written and deleted
// in the transaction of the use case that indexes or deletes the chunks.
const TABLES = [
  `CREATE TABLE "recordings" ("id" varchar PRIMARY KEY, "createdAt" timestamp NOT NULL DEFAULT now(), "updatedAt" timestamp NOT NULL DEFAULT now(), "name" varchar NOT NULL, "namePending" boolean NOT NULL DEFAULT false, "orgId" varchar NOT NULL, "userId" varchar, "workspaceId" varchar, "teamId" varchar, "isOrgOwned" boolean NOT NULL DEFAULT false, "createdByUserId" varchar)`,
  `CREATE TABLE "recording_summaries" ("id" varchar PRIMARY KEY, "createdAt" timestamp NOT NULL DEFAULT now(), "updatedAt" timestamp NOT NULL DEFAULT now(), "recordingId" varchar NOT NULL REFERENCES "recordings"("id") ON DELETE CASCADE, "builtInTemplate" boolean NOT NULL DEFAULT false, "createdWithRecording" boolean NOT NULL DEFAULT false, "runId" uuid NOT NULL, "status" varchar NOT NULL, "triggeredByUserId" varchar, "content" text, "modelId" varchar, "modelName" varchar, "generatedAt" timestamp, "failure" varchar)`,
  `CREATE TABLE "sources" ("id" varchar PRIMARY KEY, "name" varchar NOT NULL, "status" varchar NOT NULL, "storageKey" varchar, "processingErrorCode" varchar, "recordingId" varchar UNIQUE REFERENCES "recordings"("id") ON DELETE CASCADE)`,
  `CREATE TABLE "source_transcript_segments" ("id" varchar PRIMARY KEY)`,
  `CREATE TABLE "source_content_chunks" ("id" varchar PRIMARY KEY, "content" text NOT NULL, "meta" jsonb NOT NULL, "sourceId" varchar NOT NULL REFERENCES "sources"("id") ON DELETE CASCADE)`,
  `CREATE TABLE "index_entries" ("documentId" varchar NOT NULL, "chunkId" varchar NOT NULL)`,
];

interface Gate {
  promise: Promise<void>;
  open: () => void;
}

function gate(): Gate {
  let open = () => {};
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { promise, open };
}

describe('Deleting minutes while their run generates or indexes them', () => {
  let db: DataSource;
  let schema: string;
  let txHost: TransactionHost<TransactionalAdapterTypeOrm>;
  let recordings: LocalRecordingRepository;
  let summaries: LocalRecordingSummaryRepository;
  let generate: GenerateRecordingSummaryUseCase;
  let deleteSummary: DeleteRecordingSummaryUseCase;
  let writer: { write: jest.Mock<Promise<WrittenRecordingSummary>, []> };
  let ingest: jest.Mock<Promise<void>, [IngestBulkContentCommand]>;

  const orgId = randomUUID();
  const userId = randomUUID();
  let recordingId: UUID;
  let summaryId: UUID;
  let runId: UUID;

  const written: WrittenRecordingSummary = {
    summary: {
      content: '## Thema\n\nHaushalt 2027\n\n## Beschlüsse\n\nAngenommen',
      title: 'Haushalt 2027',
      modelId: randomUUID(),
      modelName: 'Mistral Large (Mistral)',
      generatedAt: new Date('2026-12-16T10:00:00Z'),
    },
    suggestedSpeakers: [],
  };

  const manager = () => txHost.tx;

  beforeAll(async () => {
    schema = `ayc2583_${randomUUID().replaceAll('-', '')}`;
    const config = typeormConfigRaw as PostgresConnectionOptions;
    db = new DataSource({
      ...config,
      entities: schemas,
      migrations: [],
      migrationsRun: false,
      logging: false,
      // The sources module's raw SQL names its tables without a schema.
      extra: {
        ...config.extra,
        options: `-c search_path=${schema} -c application_name=${schema}`,
      },
    });
    await db.initialize();
    await db.query(`CREATE SCHEMA "${schema}"`);
    for (const statement of TABLES) await db.query(statement);

    const adapter = new TransactionalAdapterTypeOrm({
      dataSourceToken: DataSource,
    });
    txHost = new TransactionHost<TransactionalAdapterTypeOrm>({
      ...adapter.optionsFactory(db),
      connectionName: undefined,
      enableTransactionProxy: false,
      defaultTxOptions: {},
      extraProviderTokens: [],
    });
    recordings = new LocalRecordingRepository(
      db.getRepository(RecordingRecord),
      new RecordingMapper(),
      txHost,
      db.getRepository(SourceRecord),
    );
    summaries = new LocalRecordingSummaryRepository(
      db.getRepository(RecordingSummaryRecord),
      new RecordingSummaryMapper(),
      txHost,
    );
    const transcripts = new LocalSourceTranscriptRepository(
      db.getRepository(SourceTranscriptSegmentRecord),
      txHost,
    );
    ingest = jest.fn();
    const indexer = new TranscriptSummaryIndexer(
      {
        execute: ({ text }: { text: string }) =>
          new SplitResult(
            text.split('\n\n## ').map((part) => new TextChunk(part)),
            {},
          ),
      } as unknown as SplitTextUseCase,
      { execute: ingest } as unknown as IngestBulkContentUseCase,
      {
        execute: async ({ documentId, chunkIds }: DeleteContentCommand) => {
          await manager().query(
            `DELETE FROM index_entries WHERE "documentId" = $1 AND "chunkId" = ANY($2)`,
            [documentId, chunkIds],
          );
        },
      } as unknown as DeleteContentUseCase,
      createMockSourceReindexRepository(),
    );
    writer = { write: jest.fn() };
    generate = new GenerateRecordingSummaryUseCase(
      recordings,
      summaries,
      {
        suggestNames: () => Promise.resolve(),
      } as unknown as RecordingSpeakerNameRepository,
      writer as unknown as RecordingSummaryWriter,
      new IndexTranscriptSummaryUseCase(transcripts, indexer),
    );
    deleteSummary = new DeleteRecordingSummaryUseCase(
      recordings,
      summaries,
      {
        requireWrite: () => Promise.resolve(),
      } as unknown as RecordingAccessService,
      new DeleteTranscriptSummaryUseCase(transcripts, indexer),
    );
  }, 30_000);

  afterAll(async () => {
    if (!db?.isInitialized) return;
    await db.query(`DROP SCHEMA "${schema}" CASCADE`);
    await db.destroy();
  }, 30_000);

  beforeEach(async () => {
    recordingId = randomUUID();
    summaryId = randomUUID();
    runId = randomUUID();
    const audioId = randomUUID();
    await db.query(
      `INSERT INTO recordings ("id", "name", "orgId", "userId") VALUES ($1, 'Bauausschuss', $2, $3)`,
      [recordingId, orgId, userId],
    );
    await db.query(
      `INSERT INTO sources ("id", "name", "status", "recordingId") VALUES ($1, 'bauausschuss.mp3', 'ready', $2)`,
      [audioId, recordingId],
    );
    await db.query(
      `INSERT INTO recording_summaries ("id", "recordingId", "builtInTemplate", "createdWithRecording", "runId", "status", "triggeredByUserId")
       VALUES ($1, $2, true, true, $3, 'pending', $4)`,
      [summaryId, recordingId, runId, userId],
    );
    writer.write.mockReset().mockResolvedValue(written);
    ingest.mockReset().mockImplementation(async ({ entries }) => {
      for (const { documentId, chunkId } of entries) {
        await manager().query(
          `INSERT INTO index_entries ("documentId", "chunkId") VALUES ($1, $2)`,
          [documentId, chunkId],
        );
      }
    });
  });

  afterEach(() => jest.restoreAllMocks());

  const runGeneration = () =>
    generate.execute(new GenerateRecordingSummaryCommand(runId, summaryId));
  const deleteMinutes = () =>
    deleteSummary.execute(
      new DeleteRecordingSummaryCommand(recordingId, summaryId),
    );

  async function leftovers() {
    const [row]: { summaries: string; chunks: string; entries: string }[] =
      await db.query(
        `SELECT
           (SELECT COUNT(*) FROM recording_summaries WHERE "recordingId" = $1) AS summaries,
           (SELECT COUNT(*) FROM source_content_chunks chunk JOIN sources audio ON audio.id = chunk."sourceId" WHERE audio."recordingId" = $1) AS chunks,
           (SELECT COUNT(*) FROM index_entries entry JOIN sources audio ON audio.id = entry."documentId" WHERE audio."recordingId" = $1) AS entries`,
        [recordingId],
      );
    return {
      summaries: Number(row.summaries),
      chunks: Number(row.chunks),
      entries: Number(row.entries),
    };
  }

  async function waitUntilBlocked(): Promise<void> {
    for (let attempt = 0; attempt < 100; attempt++) {
      const [{ count }]: { count: string }[] = await db.query(
        `SELECT COUNT(*) AS count FROM pg_stat_activity
         WHERE wait_event_type = 'Lock' AND application_name = $1`,
        [schema],
      );
      if (Number(count) > 0) return;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error('The deletion never waited for a lock');
  }

  it('indexes the minutes of an undisturbed run, and their deletion takes chunks and index entries along', async () => {
    await runGeneration();
    expect(await leftovers()).toEqual({ summaries: 1, chunks: 2, entries: 2 });

    await deleteMinutes();

    expect(await leftovers()).toEqual({ summaries: 0, chunks: 0, entries: 0 });
  });

  it('leaves nothing behind when the minutes are deleted while their text is generated', async () => {
    const generating = gate();
    const resume = gate();
    writer.write.mockImplementation(async () => {
      generating.open();
      await resume.promise;
      return written;
    });

    const generation = runGeneration();
    await generating.promise;
    await deleteMinutes();
    resume.open();
    await generation;

    expect(await leftovers()).toEqual({ summaries: 0, chunks: 0, entries: 0 });
  });

  it('leaves nothing behind when the minutes are deleted after their text was stored, before it is indexed', async () => {
    // A run tried again after indexing failed finds its text stored.
    await db.query(
      `UPDATE recording_summaries SET content = $2 WHERE id = $1`,
      [summaryId, written.summary.content],
    );
    const claim = summaries.claim.bind(summaries);
    jest.spyOn(summaries, 'claim').mockImplementation(async (run) => {
      const claimed = await claim(run);
      await deleteMinutes();
      return claimed;
    });

    await runGeneration();

    expect(writer.write).not.toHaveBeenCalled();
    expect(ingest).not.toHaveBeenCalled();
    expect(await leftovers()).toEqual({ summaries: 0, chunks: 0, entries: 0 });
  });

  it('leaves nothing behind when the minutes are deleted while they are indexed', async () => {
    const indexing = gate();
    const resume = gate();
    const write = ingest.getMockImplementation()!;
    ingest.mockImplementation(async (command) => {
      await write(command);
      indexing.open();
      await resume.promise;
    });

    const generation = runGeneration();
    await indexing.promise;
    const deletion = deleteMinutes();
    await waitUntilBlocked();
    resume.open();
    await generation;
    await deletion;

    expect(await leftovers()).toEqual({ summaries: 0, chunks: 0, entries: 0 });
  });
});
