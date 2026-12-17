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
import { CreateRecordingTemplateDefaultsTable1797379447905 } from 'src/db/migrations/1797379447905-CreateRecordingTemplateDefaultsTable';
import type { RecordingTemplateReader } from 'src/domain/recording-templates/application/ports/recording-template-default.repository.port';
import {
  BUILT_IN_RECORDING_TEMPLATE,
  BUILT_IN_RECORDING_TEMPLATE_ID,
} from 'src/domain/recording-templates/domain/built-in-recording-template';
import {
  RecordingTemplateDefault,
  type RecordingTemplateDefaultOwner,
} from 'src/domain/recording-templates/domain/recording-template-default.entity';
import { LocalRecordingTemplateDefaultRepository } from './local-recording-template-default.repository';
import { RecordingTemplateDefaultMapper } from './mappers/recording-template-default.mapper';
import { RecordingTemplateMapper } from './mappers/recording-template.mapper';
import { RecordingTemplateDefaultRecord } from './schema/recording-template-default.record';
import { RecordingTemplateRecord } from './schema/recording-template.record';

const ownerColumns = {
  orgId: { type: String },
  userId: { type: String, nullable: true },
  workspaceId: { type: String, nullable: true },
  teamId: { type: String, nullable: true },
  isOrgOwned: { type: Boolean },
} as const;

// ts-jest drops the column types of some records, so the queried tables are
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
    ...ownerColumns,
  },
});

const defaultSchema = new EntitySchema<RecordingTemplateDefaultRecord>({
  name: 'RecordingTemplateDefaultRecord',
  target: RecordingTemplateDefaultRecord,
  tableName: 'recording_template_defaults',
  columns: {
    id: { type: String, primary: true },
    createdAt: { type: 'timestamp', createDate: true },
    updatedAt: { type: 'timestamp', updateDate: true },
    ...ownerColumns,
    templateId: { type: String, nullable: true },
  },
  relations: {
    template: {
      type: 'many-to-one',
      target: 'RecordingTemplateRecord',
      joinColumn: { name: 'templateId' },
    },
  },
});

// The owner tables as far as the migrations reference them, so the real
// migrations create the tables, their owner rules and their foreign keys.
const OWNER_TABLES = ['orgs', 'users', 'teams', 'workspaces'].map(
  (table) => `CREATE TABLE "${table}" ("id" varchar PRIMARY KEY)`,
);

describe('Recording template default persistence', () => {
  let db: DataSource;
  let runner: QueryRunner;
  let repository: LocalRecordingTemplateDefaultRepository;
  let schema: string;

  const orgId = randomUUID();
  const otherOrgId = randomUUID();
  const userId = randomUUID();
  const teamId = randomUUID();
  const workspaceId = randomUUID();
  const templates = {} as Record<
    'personal' | 'team' | 'workspace' | 'org' | 'otherOrg',
    UUID
  >;

  const person = { type: 'personal', userId } as const;
  const team = { type: 'team', teamId } as const;
  const workspace = { type: 'workspace', workspaceId } as const;
  const org = { type: 'org', orgId } as const;
  const otherOrg = { type: 'org', orgId: otherOrgId } as const;
  const teamMember: RecordingTemplateReader = {
    userId,
    orgId,
    teamIds: [teamId],
    workspaceIds: [workspaceId],
  };

  beforeAll(async () => {
    schema = `ayc2585_${randomUUID().replaceAll('-', '')}`;
    db = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      schema,
      entities: [templateSchema, defaultSchema],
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
    await new CreateRecordingTemplateDefaultsTable1797379447905().up(setup);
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
    repository = new LocalRecordingTemplateDefaultRepository(
      db.getRepository(RecordingTemplateDefaultRecord),
      new RecordingTemplateDefaultMapper(new RecordingTemplateMapper()),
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
      users: [userId],
      teams: [teamId],
      workspaces: [workspaceId],
    };
    for (const [table, ids] of Object.entries(rows)) {
      for (const id of ids) {
        await manager.query(`INSERT INTO "${table}" ("id") VALUES ($1)`, [id]);
      }
    }
    templates.personal = await insertTemplate(manager, { orgId, userId });
    templates.team = await insertTemplate(manager, { orgId, teamId });
    templates.workspace = await insertTemplate(manager, {
      orgId,
      workspaceId,
    });
    templates.org = await insertTemplate(manager, { orgId, isOrgOwned: true });
    templates.otherOrg = await insertTemplate(manager, {
      orgId: otherOrgId,
      isOrgOwned: true,
    });
  }

  async function insertTemplate(
    manager: EntityManager,
    owner: {
      orgId: UUID;
      userId?: UUID;
      workspaceId?: UUID;
      teamId?: UUID;
      isOrgOwned?: boolean;
    },
  ): Promise<UUID> {
    const id = randomUUID();
    await manager.query(
      `INSERT INTO "recording_templates" ("id", "name", "instructions", "orgId", "userId", "workspaceId", "teamId", "isOrgOwned")
       VALUES ($1, 'Ratsprotokoll', 'Abschnitte: Tagesordnung, Beschlüsse', $2, $3, $4, $5, $6)`,
      [
        id,
        owner.orgId,
        owner.userId ?? null,
        owner.workspaceId ?? null,
        owner.teamId ?? null,
        owner.isOrgOwned ?? false,
      ],
    );
    return id;
  }

  function setDefault(
    owner: RecordingTemplateDefaultOwner,
    templateId: UUID,
    tenant: UUID = orgId,
  ): Promise<void> {
    return repository.save(
      new RecordingTemplateDefault({ orgId: tenant, owner, templateId }),
    );
  }

  async function storedTemplateIds(
    owners: RecordingTemplateDefaultOwner[],
    reader: RecordingTemplateReader = teamMember,
  ): Promise<Record<string, UUID>> {
    const defaults = await repository.findForOwners(owners, reader);
    return Object.fromEntries(
      defaults.map(({ owner, template }) => [owner.type, template.id]),
    );
  }

  async function rowCount(): Promise<number> {
    const [{ count }]: { count: string }[] = await runner.query(
      `SELECT count(*) FROM "recording_template_defaults"`,
    );
    return Number(count);
  }

  it('keeps one default per owner: setting it again replaces the template', async () => {
    await setDefault(person, templates.personal);
    await setDefault(team, templates.team);
    await setDefault(org, templates.org);

    await setDefault(person, templates.team);
    await setDefault(team, BUILT_IN_RECORDING_TEMPLATE_ID);
    await setDefault(org, BUILT_IN_RECORDING_TEMPLATE_ID);

    expect(await storedTemplateIds([person, team, org])).toEqual({
      personal: templates.team,
      team: BUILT_IN_RECORDING_TEMPLATE_ID,
      org: BUILT_IN_RECORDING_TEMPLATE_ID,
    });
    expect(await rowCount()).toBe(3);
  });

  it('returns the built-in template for a default stored as it', async () => {
    await setDefault(workspace, BUILT_IN_RECORDING_TEMPLATE_ID);

    const [stored] = await repository.findForOwners([workspace], teamMember);

    expect(stored.template).toBe(BUILT_IN_RECORDING_TEMPLATE);
  });

  it('returns only the defaults of the requested owners in the reader’s organization', async () => {
    await setDefault(person, templates.personal);
    await setDefault(workspace, templates.workspace);
    await setDefault(otherOrg, templates.otherOrg, otherOrgId);

    expect(await storedTemplateIds([workspace, org, otherOrg])).toEqual({
      workspace: templates.workspace,
    });
  });

  it('leaves out a personal default on a team template once the user has left the team', async () => {
    await setDefault(person, templates.team);
    await setDefault(org, templates.org);

    expect(
      await storedTemplateIds([person, org], { ...teamMember, teamIds: [] }),
    ).toEqual({ org: templates.org });
  });

  it('deleting a template removes the defaults that point at it', async () => {
    await setDefault(person, templates.org);
    await setDefault(workspace, templates.org);
    await setDefault(team, templates.team);

    await runner.query(`DELETE FROM "recording_templates" WHERE "id" = $1`, [
      templates.org,
    ]);

    expect(await storedTemplateIds([person, workspace, team])).toEqual({
      team: templates.team,
    });
  });

  it('deleting a user, team or workspace removes its default and keeps the organization’s', async () => {
    await setDefault(person, BUILT_IN_RECORDING_TEMPLATE_ID);
    await setDefault(team, BUILT_IN_RECORDING_TEMPLATE_ID);
    await setDefault(workspace, BUILT_IN_RECORDING_TEMPLATE_ID);
    await setDefault(org, BUILT_IN_RECORDING_TEMPLATE_ID);

    await runner.query(`DELETE FROM "users" WHERE "id" = $1`, [userId]);
    await runner.query(`DELETE FROM "teams" WHERE "id" = $1`, [teamId]);
    await runner.query(`DELETE FROM "workspaces" WHERE "id" = $1`, [
      workspaceId,
    ]);

    expect(await storedTemplateIds([person, team, workspace, org])).toEqual({
      org: BUILT_IN_RECORDING_TEMPLATE_ID,
    });
  });

  it('deleting an organization removes its defaults', async () => {
    await setDefault(org, BUILT_IN_RECORDING_TEMPLATE_ID);
    await setDefault(otherOrg, BUILT_IN_RECORDING_TEMPLATE_ID, otherOrgId);

    await runner.query(`DELETE FROM "orgs" WHERE "id" = $1`, [orgId]);

    expect(await rowCount()).toBe(1);
  });

  it('clearing an owner’s default keeps the others', async () => {
    await setDefault(person, templates.personal);
    await setDefault(org, templates.org);
    await setDefault(otherOrg, templates.otherOrg, otherOrgId);

    await repository.delete(org);
    await repository.delete(person);

    expect(await rowCount()).toBe(1);
    expect(
      await storedTemplateIds([otherOrg], {
        ...teamMember,
        orgId: otherOrgId,
      }),
    ).toEqual({ org: templates.otherOrg });
  });

  it('rejects a default with no owner or two owners', async () => {
    for (const owner of [
      { userId: null, isOrgOwned: false },
      { userId, isOrgOwned: true },
    ]) {
      await runner.query('SAVEPOINT owner_check');
      await expect(
        runner.query(
          `INSERT INTO "recording_template_defaults" ("id", "orgId", "userId", "isOrgOwned") VALUES ($1, $2, $3, $4)`,
          [randomUUID(), orgId, owner.userId, owner.isOrgOwned],
        ),
      ).rejects.toThrow(/CHK_recording_template_defaults_single_owner/);
      await runner.query('ROLLBACK TO SAVEPOINT owner_check');
    }
  });
});
