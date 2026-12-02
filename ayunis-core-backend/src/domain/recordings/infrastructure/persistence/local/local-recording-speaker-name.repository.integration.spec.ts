import { randomUUID, type UUID } from 'crypto';
import { DataSource, EntitySchema, type QueryRunner } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { AddRecordingSpeakerNames1796160367714 } from 'src/db/migrations/1796160367714-AddRecordingSpeakerNames';
import { LocalRecordingSpeakerNameRepository } from './local-recording-speaker-name.repository';
import { RecordingSpeakerNameRecord } from './schema/recording-speaker-name.record';

// ts-jest drops the column types of some records, so the table is declared
// explicitly against the migrated schema.
const speakerNameSchema = new EntitySchema<RecordingSpeakerNameRecord>({
  name: 'RecordingSpeakerNameRecord',
  target: RecordingSpeakerNameRecord,
  tableName: 'recording_speaker_names',
  columns: {
    id: { type: String, primary: true },
    createdAt: { type: 'timestamp', createDate: true },
    updatedAt: { type: 'timestamp', updateDate: true },
    recordingId: { type: String },
    label: { type: String },
    name: { type: String },
  },
});

describe('Recording speaker name persistence', () => {
  let db: DataSource;
  let runner: QueryRunner;
  let repository: LocalRecordingSpeakerNameRepository;
  let schema: string;
  let recordingId: UUID;
  let otherRecordingId: UUID;

  beforeAll(async () => {
    schema = `ayc2235_${randomUUID().replaceAll('-', '')}`;
    db = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      schema,
      entities: [speakerNameSchema],
      migrations: [],
      migrationsRun: false,
      logging: false,
    });
    await db.initialize();
    const setup = db.createQueryRunner();
    await setup.createSchema(schema, true);
    await setup.query(`SET search_path TO "${schema}"`);
    await setup.query(`CREATE TABLE "recordings" ("id" varchar PRIMARY KEY)`);
    await new AddRecordingSpeakerNames1796160367714().up(setup);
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
    repository = new LocalRecordingSpeakerNameRepository(
      db.getRepository(RecordingSpeakerNameRecord),
      { tx: runner.manager } as never,
    );
    recordingId = randomUUID();
    otherRecordingId = randomUUID();
    await runner.query(`INSERT INTO "recordings" ("id") VALUES ($1), ($2)`, [
      recordingId,
      otherRecordingId,
    ]);
  });

  afterEach(async () => {
    await runner.rollbackTransaction();
    await runner.release();
  });

  async function countRows(): Promise<number> {
    const [{ count }] = (await runner.query(
      `SELECT count(*)::int AS count FROM "recording_speaker_names"`,
    )) as { count: number }[];
    return count;
  }

  it('renames a named speaker in place instead of adding a second name', async () => {
    await repository.setName(recordingId, 'speaker_0', 'Daniel');
    await repository.setName(recordingId, 'speaker_0', 'Daniel Benner');

    expect(await repository.findByRecordingId(recordingId)).toEqual(
      new Map([['speaker_0', 'Daniel Benner']]),
    );
    expect(await countRows()).toBe(1);
  });

  it('keeps the names of one recording apart from the same labels of another', async () => {
    await repository.setName(recordingId, 'speaker_0', 'Daniel');
    await repository.setName(otherRecordingId, 'speaker_0', 'Anna');
    await repository.clearName(otherRecordingId, 'speaker_0');

    expect(await repository.findByRecordingId(recordingId)).toEqual(
      new Map([['speaker_0', 'Daniel']]),
    );
    expect(await repository.findByRecordingId(otherRecordingId)).toEqual(
      new Map(),
    );
  });

  it('names a speaker again after its name was cleared, leaving the others named', async () => {
    await repository.setName(recordingId, 'speaker_0', 'Daniel');
    await repository.setName(recordingId, 'speaker_1', 'Daniel');
    await repository.clearName(recordingId, 'speaker_0');

    expect(await repository.findByRecordingId(recordingId)).toEqual(
      new Map([['speaker_1', 'Daniel']]),
    );

    await repository.setName(recordingId, 'speaker_0', 'Anna');

    expect(await repository.findByRecordingId(recordingId)).toEqual(
      new Map([
        ['speaker_0', 'Anna'],
        ['speaker_1', 'Daniel'],
      ]),
    );
  });

  it('reads the names of several recordings at once, each under its own recording', async () => {
    await repository.setName(recordingId, 'speaker_0', 'Daniel');
    await repository.setName(recordingId, 'speaker_1', 'Anna');
    await repository.setName(otherRecordingId, 'speaker_0', 'Bernd');

    expect(
      await repository.findByRecordingIds([recordingId, otherRecordingId]),
    ).toEqual(
      new Map([
        [
          recordingId,
          new Map([
            ['speaker_0', 'Daniel'],
            ['speaker_1', 'Anna'],
          ]),
        ],
        [otherRecordingId, new Map([['speaker_0', 'Bernd']])],
      ]),
    );
    expect(await repository.findByRecordingIds([otherRecordingId])).toEqual(
      new Map([[otherRecordingId, new Map([['speaker_0', 'Bernd']])]]),
    );
  });

  it('deletes the names with their recording', async () => {
    await repository.setName(recordingId, 'speaker_0', 'Daniel');
    await repository.setName(otherRecordingId, 'speaker_0', 'Anna');

    await runner.query(`DELETE FROM "recordings" WHERE "id" = $1`, [
      recordingId,
    ]);

    expect(await repository.findByRecordingId(recordingId)).toEqual(new Map());
    expect(await countRows()).toBe(1);
  });
});
