import { randomUUID, type UUID } from 'crypto';
import { DataSource, EntitySchema, type QueryRunner } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { AddRecordingSummaries1794455121468 } from 'src/db/migrations/1794455121468-AddRecordingSummaries';
import { AllowSeveralRecordingSummaries1797372565054 } from 'src/db/migrations/1797372565054-AllowSeveralRecordingSummaries';
import { BackfillRecordingSummarySets1797372565055 } from 'src/db/migrations/1797372565055-BackfillRecordingSummarySets';
import { AddTemplateToRecordingSummaries1797380364674 } from 'src/db/migrations/1797380364674-AddTemplateToRecordingSummaries';
import type { CopiedRecordingTemplate } from 'src/domain/recordings/domain/recording-summary.entity';
import { RecordingSummaryFailure } from 'src/domain/recordings/domain/recording-summary-failure.enum';
import { RecordingSummaryStatus } from 'src/domain/recordings/domain/recording-summary-status.enum';
import { LocalRecordingSummaryRepository } from './local-recording-summary.repository';
import { RecordingSummaryMapper } from './mappers/recording-summary.mapper';
import { RecordingSummaryRecord } from './schema/recording-summary.record';

// ts-jest drops the column types of some records, so the table is declared
// explicitly against the migrated schema.
const summarySchema = new EntitySchema<RecordingSummaryRecord>({
  name: 'RecordingSummaryRecord',
  target: RecordingSummaryRecord,
  tableName: 'recording_summaries',
  columns: {
    id: { type: String, primary: true },
    createdAt: { type: 'timestamp', createDate: true },
    updatedAt: { type: 'timestamp', updateDate: true },
    recordingId: { type: String },
    builtInTemplate: { type: Boolean },
    templateId: { type: String, nullable: true },
    templateName: { type: String, nullable: true },
    templateInstructions: { type: 'text', nullable: true },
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
});

// The tables the summaries migration references, reduced to what it needs.
const PRE_MIGRATION_TABLES = [
  `CREATE TABLE "users" ("id" varchar PRIMARY KEY)`,
  `CREATE TABLE "models" ("id" varchar PRIMARY KEY)`,
  `CREATE TABLE "recordings" ("id" varchar PRIMARY KEY)`,
  `CREATE TABLE "recording_templates" ("id" varchar PRIMARY KEY)`,
  `CREATE TABLE "sources" ("id" varchar PRIMARY KEY, "recordingId" varchar UNIQUE REFERENCES "recordings"("id") ON DELETE CASCADE)`,
  `CREATE TABLE "source_content_chunks" ("id" varchar PRIMARY KEY, "sourceId" varchar REFERENCES "sources"("id") ON DELETE CASCADE, "content" varchar NOT NULL, "meta" jsonb NOT NULL)`,
];

/** Keeps the migration's public-qualified enum types inside the test schema. */
function inSchema(runner: QueryRunner, schema: string): QueryRunner {
  return new Proxy(runner, {
    get(target, property, receiver) {
      if (property !== 'query') return Reflect.get(target, property, receiver);
      return (sql: string, parameters?: unknown[]) =>
        target.query(sql.replaceAll('"public".', `"${schema}".`), parameters);
    },
  });
}

describe('Recording summary persistence', () => {
  let db: DataSource;
  let runner: QueryRunner;
  let repository: LocalRecordingSummaryRepository;
  let schema: string;

  const uploaderId = randomUUID();
  const managerId = randomUUID();
  const modelId = randomUUID();
  let recordingId: UUID;
  let audioId: UUID;

  const stored = {
    content: '## Thema\n\nHaushalt',
    modelId,
    modelName: 'Mistral Large (Mistral)',
    generatedAt: new Date('2026-11-12T10:00:00Z'),
  };
  const generated = { ...stored, title: null };

  /** Another set of the recording's minutes, from a template that was deleted since. */
  async function addSet(runId: UUID = randomUUID()): Promise<UUID> {
    const id = randomUUID();
    await runner.query(
      `INSERT INTO "recording_summaries" ("id", "recordingId", "runId", "status", "triggeredByUserId", "templateName", "templateInstructions", "createdAt")
       VALUES ($1, $2, $3, 'pending', $4, 'Ratsprotokoll', 'Abschnitte.', now() + interval '1 minute')`,
      [id, recordingId, runId, managerId],
    );
    return id;
  }

  async function storedTemplate(): Promise<CopiedRecordingTemplate> {
    const templateId = randomUUID();
    await runner.query(`INSERT INTO "recording_templates" ("id") VALUES ($1)`, [
      templateId,
    ]);
    return {
      templateId,
      name: 'Ratsprotokoll',
      instructions: 'Gliedere nach Tagesordnungspunkten.',
    };
  }

  beforeAll(async () => {
    schema = `ayc1653_${randomUUID().replaceAll('-', '')}`;
    db = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      schema,
      entities: [summarySchema],
      migrations: [],
      migrationsRun: false,
      logging: false,
    });
    await db.initialize();
    const setup = db.createQueryRunner();
    await setup.createSchema(schema, true);
    await setup.query(`SET search_path TO "${schema}"`);
    for (const statement of PRE_MIGRATION_TABLES) await setup.query(statement);
    for (const migration of [
      new AddRecordingSummaries1794455121468(),
      new AllowSeveralRecordingSummaries1797372565054(),
      new BackfillRecordingSummarySets1797372565055(),
      new AddTemplateToRecordingSummaries1797380364674(),
    ]) {
      await migration.up(inSchema(setup, schema));
    }
    await setup.query('SET search_path TO public');
    await setup.release();
  }, 30_000);

  afterAll(async () => {
    if (!db?.isInitialized) return;
    await db.query(`DROP SCHEMA "${schema}" CASCADE`);
    await db.destroy();
  }, 30_000);

  beforeEach(async () => {
    runner = db.createQueryRunner();
    await runner.startTransaction();
    await runner.query(`SET LOCAL search_path TO "${schema}"`);
    repository = new LocalRecordingSummaryRepository(
      db.getRepository(RecordingSummaryRecord),
      new RecordingSummaryMapper(),
      { tx: runner.manager } as never,
    );
    recordingId = randomUUID();
    audioId = randomUUID();
    await runner.query(`INSERT INTO "users" ("id") VALUES ($1), ($2)`, [
      uploaderId,
      managerId,
    ]);
    await runner.query(`INSERT INTO "models" ("id") VALUES ($1)`, [modelId]);
    await runner.query(`INSERT INTO "recordings" ("id") VALUES ($1)`, [
      recordingId,
    ]);
    await runner.query(
      `INSERT INTO "sources" ("id", "recordingId") VALUES ($1, $2)`,
      [audioId, recordingId],
    );
  });

  afterEach(async () => {
    await runner.rollbackTransaction();
    await runner.release();
  });

  async function start(runId: UUID = randomUUID()) {
    await repository.createPending(recordingId, runId, uploaderId, null);
    const [summary] = await repository.findPendingForAudio(audioId);
    if (!summary) throw new Error('The summary did not start');
    return summary;
  }

  it('queues one built-in run with the recording, billed to the uploader, that waits for the transcript of its audio', async () => {
    const first = await start();
    await repository.createPending(recordingId, randomUUID(), managerId, null);

    expect(first).toMatchObject({
      recordingId,
      builtInTemplate: true,
      createdWithRecording: true,
      status: RecordingSummaryStatus.PENDING,
      triggeredByUserId: uploaderId,
    });
    await expect(repository.findByRecordingId(recordingId)).resolves.toEqual([
      first,
    ]);
    await expect(repository.findPendingForAudio(randomUUID())).resolves.toEqual(
      [],
    );
    await repository.claim({ summaryId: first.id, runId: first.runId });
    await expect(repository.findPendingForAudio(audioId)).resolves.toEqual([]);
  });

  it('keeps at most one built-in set and one set created with the recording per recording', async () => {
    await start();

    for (const insert of [
      `INSERT INTO "recording_summaries" ("id", "recordingId", "runId", "status", "builtInTemplate")
       VALUES ($1, $2, $3, 'pending', true)`,
      `INSERT INTO "recording_summaries" ("id", "recordingId", "runId", "status", "createdWithRecording", "templateName", "templateInstructions")
       VALUES ($1, $2, $3, 'pending', true, 'Ratsprotokoll', 'Abschnitte.')`,
    ]) {
      await runner.query('SAVEPOINT duplicate');
      await expect(
        runner.query(insert, [randomUUID(), recordingId, randomUUID()]),
      ).rejects.toThrow(/duplicate key/);
      await runner.query('ROLLBACK TO SAVEPOINT duplicate');
    }
  });

  it('lets only the current run write its result, and only once', async () => {
    const { id: summaryId, runId } = await start();
    const run = { summaryId, runId };

    await expect(
      repository.claim({ summaryId, runId: randomUUID() }),
    ).resolves.toBeNull();
    await expect(repository.claim(run)).resolves.toMatchObject({
      status: RecordingSummaryStatus.RUNNING,
    });
    await expect(repository.markReady(run)).resolves.toBe(false);
    await expect(repository.saveContent(run, generated)).resolves.toBe(true);
    await expect(repository.markReady(run)).resolves.toBe(true);

    await expect(repository.claim(run)).resolves.toBeNull();
    await expect(
      repository.markFailed(run, RecordingSummaryFailure.PROVIDER_ERROR),
    ).resolves.toBe(false);
    await expect(
      repository.findOfRecording(recordingId, summaryId),
    ).resolves.toMatchObject({
      status: RecordingSummaryStatus.READY,
      ...stored,
      failure: null,
    });
  });

  it('claims a run by its run id alone, for jobs queued before a recording could have several sets', async () => {
    const { id, runId } = await start();

    await expect(repository.claim({ runId })).resolves.toMatchObject({
      id,
      status: RecordingSummaryStatus.RUNNING,
    });
    await expect(
      repository.markFailed({ runId }, RecordingSummaryFailure.PROVIDER_ERROR),
    ).resolves.toBe(true);
  });

  it("writes one set's run without touching the recording's other sets, and lists the set created with the recording first", async () => {
    const created = await start();
    const addedRunId = randomUUID();
    const addedId = await addSet(addedRunId);
    const run = { summaryId: created.id, runId: created.runId };

    await expect(
      repository.claim({ summaryId: addedId, runId: created.runId }),
    ).resolves.toBeNull();
    await repository.claim(run);
    await repository.saveContent(run, generated);
    await repository.markReady(run);
    await expect(
      repository.replaceContent(created.id, '## Bearbeitet'),
    ).resolves.toBe(true);

    const sets = await repository.findByRecordingId(recordingId);
    expect(sets.map(({ id }) => id)).toEqual([created.id, addedId]);
    expect(sets[1]).toMatchObject({
      runId: addedRunId,
      status: RecordingSummaryStatus.PENDING,
      builtInTemplate: false,
      template: {
        templateId: null,
        name: 'Ratsprotokoll',
        instructions: 'Abschnitte.',
      },
      createdWithRecording: false,
      content: null,
    });
    const listed = await repository.findByRecordingIds([recordingId]);
    expect(listed.get(recordingId)?.map(({ id }) => id)).toEqual([
      created.id,
      addedId,
    ]);
    await expect(repository.findPendingForAudio(audioId)).resolves.toEqual([
      expect.objectContaining({ id: addedId }),
    ]);
  });

  it("finds no set of another recording by the recording's id", async () => {
    const { id } = await start();

    await expect(
      repository.findOfRecording(randomUUID(), id),
    ).resolves.toBeNull();
    await expect(
      repository.findOfRecording(recordingId, randomUUID()),
    ).resolves.toBeNull();
  });

  it('restarts a failed summary once, as a new run billed to the caller that keeps an already generated text', async () => {
    const { id: summaryId, runId } = await start();
    const run = { summaryId, runId };
    await repository.claim(run);
    await repository.saveContent(run, generated);
    await repository.markFailed(run, RecordingSummaryFailure.SUMMARY_FAILED);
    const retryRunId = randomUUID();

    const restarted = await repository.restartFailed(
      summaryId,
      retryRunId,
      managerId,
    );
    await expect(
      repository.restartFailed(summaryId, randomUUID(), managerId),
    ).resolves.toBeNull();

    expect(restarted).toMatchObject({
      id: summaryId,
      runId: retryRunId,
      status: RecordingSummaryStatus.PENDING,
      triggeredByUserId: managerId,
      failure: null,
      content: generated.content,
    });
    await expect(repository.claim(run)).resolves.toBeNull();
    await expect(
      repository.claim({ summaryId, runId: retryRunId }),
    ).resolves.toMatchObject({ content: generated.content });
  });

  it('replaces only the text of a generated summary and keeps who and what generated it', async () => {
    const { id: summaryId, runId } = await start();
    const run = { summaryId, runId };
    await repository.claim(run);
    await repository.saveContent(run, generated);

    await expect(
      repository.replaceContent(summaryId, '## Bearbeitet'),
    ).resolves.toBe(false);
    await repository.markReady(run);
    await expect(
      repository.replaceContent(summaryId, '## Bearbeitet'),
    ).resolves.toBe(true);

    await expect(
      repository.findOfRecording(recordingId, summaryId),
    ).resolves.toMatchObject({
      status: RecordingSummaryStatus.READY,
      runId,
      content: '## Bearbeitet',
      modelId: generated.modelId,
      triggeredByUserId: uploaderId,
    });
  });

  it('adds built-in minutes billed to the caller only while the recording has none, and again after they were deleted, whose old run then writes nothing', async () => {
    const created = await start();
    const createdRun = { summaryId: created.id, runId: created.runId };
    await repository.claim(createdRun);

    await expect(
      repository.createAdded(recordingId, randomUUID(), managerId, null),
    ).resolves.toBeNull();
    await repository.delete(created.id);
    await expect(repository.saveContent(createdRun, generated)).resolves.toBe(
      false,
    );
    await expect(
      repository.markFailed(createdRun, RecordingSummaryFailure.PROVIDER_ERROR),
    ).resolves.toBe(false);

    const addedRunId = randomUUID();
    const added = await repository.createAdded(
      recordingId,
      addedRunId,
      managerId,
      null,
    );
    expect(added).toMatchObject({
      recordingId,
      builtInTemplate: true,
      createdWithRecording: false,
      runId: addedRunId,
      status: RecordingSummaryStatus.PENDING,
      triggeredByUserId: managerId,
      content: null,
    });
    await expect(repository.findByRecordingId(recordingId)).resolves.toEqual([
      added,
    ]);
    await expect(
      repository.createAdded(recordingId, randomUUID(), managerId, null),
    ).resolves.toBeNull();
  });

  it('adds minutes from a stored template beside the built-in ones with its copied name and instructions, at most once while they exist and again after they were deleted', async () => {
    await start();
    const template = await storedTemplate();

    const added = await repository.createAdded(
      recordingId,
      randomUUID(),
      managerId,
      template,
    );
    await expect(
      repository.createAdded(recordingId, randomUUID(), managerId, template),
    ).resolves.toBeNull();

    expect(added).toMatchObject({
      builtInTemplate: false,
      template,
      createdWithRecording: false,
      status: RecordingSummaryStatus.PENDING,
    });
    await expect(
      repository.findOfRecording(recordingId, added!.id),
    ).resolves.toMatchObject({ template });
    const listed = await repository.findByRecordingIds([recordingId]);
    expect(listed.get(recordingId)?.[1]).toMatchObject({ template });

    await repository.delete(added!.id);
    await expect(
      repository.createAdded(recordingId, randomUUID(), managerId, template),
    ).resolves.toMatchObject({ template });
  });

  it('keeps minutes with their copied name and instructions when their template is deleted', async () => {
    const template = await storedTemplate();
    const added = await repository.createAdded(
      recordingId,
      randomUUID(),
      managerId,
      template,
    );

    await runner.query(`DELETE FROM "recording_templates" WHERE "id" = $1`, [
      template.templateId,
    ]);

    await expect(
      repository.findOfRecording(recordingId, added!.id),
    ).resolves.toMatchObject({
      builtInTemplate: false,
      template: {
        templateId: null,
        name: template.name,
        instructions: template.instructions,
      },
    });
  });

  it('writes nothing for a run whose recording was deleted meanwhile', async () => {
    const { id: summaryId, runId } = await start();
    const run = { summaryId, runId };
    await repository.claim(run);
    await runner.query(`DELETE FROM "recordings" WHERE "id" = $1`, [
      recordingId,
    ]);

    await expect(repository.saveContent(run, generated)).resolves.toBe(false);
    await expect(repository.markReady(run)).resolves.toBe(false);
    await expect(
      repository.markFailed(run, RecordingSummaryFailure.PROVIDER_ERROR),
    ).resolves.toBe(false);
    const [{ count }]: { count: string }[] = await runner.query(
      `SELECT COUNT(*) AS count FROM "recording_summaries"`,
    );
    expect(Number(count)).toBe(0);
  });
});
