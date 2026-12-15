import { randomUUID, type UUID } from 'crypto';
import {
  DataSource,
  EntitySchema,
  type EntityManager,
  type QueryRunner,
} from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { CreateRecordingTemplatesTable1797378697623 } from 'src/db/migrations/1797378697623-CreateRecordingTemplatesTable';
import { LocalRecordingTemplateRepository } from './local-recording-template.repository';
import { RecordingTemplateMapper } from './mappers/recording-template.mapper';
import { RecordingTemplateRecord } from './schema/recording-template.record';

// ts-jest drops the column types of some records, so the queried table is
// declared explicitly against the migrated schema.
const templateSchema = new EntitySchema<RecordingTemplateRecord>({
  name: 'RecordingTemplateRecord',
  target: RecordingTemplateRecord,
  tableName: 'recording_templates',
  columns: {
    id: { type: String, primary: true },
    createdAt: { type: 'timestamp', createDate: true },
    updatedAt: { type: 'timestamp', updateDate: true },
    name: { type: String },
    instructions: { type: String },
    orgId: { type: String },
    userId: { type: String, nullable: true },
    workspaceId: { type: String, nullable: true },
    teamId: { type: String, nullable: true },
    isOrgOwned: { type: Boolean },
  },
});

// The owner tables as far as the migration references them, so the real
// migration creates the table, its owner rule and its foreign keys.
const OWNER_TABLES = ['orgs', 'users', 'teams', 'workspaces'].map(
  (table) => `CREATE TABLE "${table}" ("id" varchar PRIMARY KEY)`,
);

describe('Recording template persistence', () => {
  let db: DataSource;
  let runner: QueryRunner;
  let repository: LocalRecordingTemplateRepository;
  let schema: string;

  const orgId = randomUUID();
  const otherOrgId = randomUUID();
  const userId = randomUUID();
  const colleagueId = randomUUID();
  const ownTeamId = randomUUID();
  const otherTeamId = randomUUID();
  const workspaceId = randomUUID();
  const otherWorkspaceId = randomUUID();

  beforeAll(async () => {
    schema = `ayc2584_${randomUUID().replaceAll('-', '')}`;
    db = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      schema,
      entities: [templateSchema],
      migrations: [],
      migrationsRun: false,
      logging: false,
    });
    await db.initialize();
    const setup = db.createQueryRunner();
    await setup.createSchema(schema, true);
    await setup.query(`SET search_path TO "${schema}"`);
    for (const statement of OWNER_TABLES) await setup.query(statement);
    await new CreateRecordingTemplatesTable1797378697623().up(setup);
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
    repository = new LocalRecordingTemplateRepository(
      db.getRepository(RecordingTemplateRecord),
      new RecordingTemplateMapper(),
      { tx: runner.manager } as never,
    );
    await seed(runner.manager);
  });

  afterEach(async () => {
    await runner.rollbackTransaction();
    await runner.release();
  });

  async function seed(manager: EntityManager): Promise<void> {
    const rows: Record<string, UUID[]> = {
      orgs: [orgId, otherOrgId],
      users: [userId, colleagueId],
      teams: [ownTeamId, otherTeamId],
      workspaces: [workspaceId, otherWorkspaceId],
    };
    for (const [table, ids] of Object.entries(rows)) {
      await manager.query(
        `INSERT INTO "${table}" ("id") VALUES ($1), ($2)`,
        ids,
      );
    }
    await insert(manager, 'personal', { orgId, userId });
    await insert(manager, 'colleaguePersonal', { orgId, userId: colleagueId });
    await insert(manager, 'workspace', { orgId, workspaceId });
    await insert(manager, 'otherWorkspace', {
      orgId,
      workspaceId: otherWorkspaceId,
    });
    await insert(manager, 'ownTeam', { orgId, teamId: ownTeamId });
    await insert(manager, 'otherTeam', { orgId, teamId: otherTeamId });
    await insert(manager, 'org', { orgId, isOrgOwned: true });
    await insert(manager, 'otherOrg', { orgId: otherOrgId, isOrgOwned: true });
  }

  async function insert(
    manager: EntityManager,
    name: string,
    owner: {
      orgId: UUID;
      userId?: UUID;
      workspaceId?: UUID;
      teamId?: UUID;
      isOrgOwned?: boolean;
    },
  ): Promise<void> {
    await manager.query(
      `INSERT INTO "recording_templates" ("id", "name", "instructions", "orgId", "userId", "workspaceId", "teamId", "isOrgOwned")
       VALUES ($1, $2, 'Abschnitte: Tagesordnung, Beschlüsse', $3, $4, $5, $6, $7)`,
      [
        randomUUID(),
        name,
        owner.orgId,
        owner.userId ?? null,
        owner.workspaceId ?? null,
        owner.teamId ?? null,
        owner.isOrgOwned ?? false,
      ],
    );
  }

  async function remainingNames(): Promise<string[]> {
    const rows: { name: string }[] = await runner.query(
      `SELECT "name" FROM "recording_templates" ORDER BY "name"`,
    );
    return rows.map(({ name }) => name);
  }

  const names = (items: { name: string }[]) => items.map(({ name }) => name);

  it('lists the own, own-team and own-organization templates, never a colleague’s, another team’s, a workspace’s or another organization’s', async () => {
    await expect(
      repository
        .findAllReadable(userId, { orgId, teamIds: [ownTeamId] })
        .then(names),
    ).resolves.toEqual(['org', 'ownTeam', 'personal']);
  });

  it('lists no personal template of the user under another organization', async () => {
    await expect(
      repository
        .findAllReadable(userId, { orgId: otherOrgId, teamIds: [] })
        .then(names),
    ).resolves.toEqual(['otherOrg']);
  });

  it('lists a workspace’s templates only for that workspace', async () => {
    await expect(
      repository.findAllByWorkspaceId(workspaceId).then(names),
    ).resolves.toEqual(['workspace']);
  });

  it.each([
    ['no owner', {}],
    ['two owners', { userId, isOrgOwned: true }],
  ])('rejects a template with %s', async (_, owner) => {
    await expect(
      insert(runner.manager, 'invalid', { orgId, ...owner }),
    ).rejects.toThrow(/CHK_recording_templates_single_owner/);
  });

  it('deleting a user deletes their personal templates and keeps all others', async () => {
    await runner.query(`DELETE FROM "users" WHERE "id" = $1`, [userId]);

    expect(await remainingNames()).toEqual([
      'colleaguePersonal',
      'org',
      'otherOrg',
      'otherTeam',
      'otherWorkspace',
      'ownTeam',
      'workspace',
    ]);
  });

  it('deleting a team or workspace deletes its templates', async () => {
    await runner.query(`DELETE FROM "teams" WHERE "id" = $1`, [ownTeamId]);
    await runner.query(`DELETE FROM "workspaces" WHERE "id" = $1`, [
      workspaceId,
    ]);

    expect(await remainingNames()).toEqual([
      'colleaguePersonal',
      'org',
      'otherOrg',
      'otherTeam',
      'otherWorkspace',
      'personal',
    ]);
  });

  it('deleting an organization deletes all of its templates', async () => {
    await runner.query(`DELETE FROM "orgs" WHERE "id" = $1`, [orgId]);

    expect(await remainingNames()).toEqual(['otherOrg']);
  });
});
