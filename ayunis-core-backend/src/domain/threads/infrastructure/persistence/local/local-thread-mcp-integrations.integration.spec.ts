import { randomUUID, type UUID } from 'crypto';
import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import { DataSource, EntitySchema } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { ThreadNotFoundError } from 'src/domain/threads/application/threads.errors';
import { LocalThreadAssignmentsRepository } from './local-thread-assignments.repository';
import type { ThreadSourceAssignmentMapper } from './mappers/thread-source-assignment.mapper';
import { ThreadKnowledgeBaseAssignmentRecord } from './schema/thread-knowledge-base-assignment.record';
import { ThreadRecord } from './schema/thread.record';
import { ThreadSourceAssignmentRecord } from './schema/thread-source-assignment.record';

// ts-jest drops the column types of the records, so the tables the queries
// touch are declared explicitly. Ids are varchar, as in the real schema.
const id = { type: 'varchar', primary: true } as const;
const threadSchema = new EntitySchema<ThreadRecord>({
  name: 'ThreadRecord',
  target: ThreadRecord,
  tableName: 'threads',
  columns: {
    id,
    userId: { type: 'varchar' },
    workspaceId: { type: 'varchar', nullable: true },
  },
  relations: {
    mcpIntegrations: {
      type: 'many-to-many',
      target: 'McpIntegrationRecord',
      joinTable: { name: 'thread_mcp_integrations' },
    },
  },
});
const mcpIntegrationSchema = new EntitySchema({
  name: 'McpIntegrationRecord',
  tableName: 'mcp_integrations',
  columns: { id },
});

describe('Attaching MCP integrations to a thread (PostgreSQL)', () => {
  let db: DataSource;
  let schema: string;
  let assignments: LocalThreadAssignmentsRepository;
  let owner: UUID;
  let workspaceId: UUID;
  let integrationIds: UUID[];

  beforeAll(async () => {
    schema = `ayc2608_${randomUUID().replaceAll('-', '')}`;
    db = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      schema,
      entities: [threadSchema, mcpIntegrationSchema],
      migrations: [],
      migrationsRun: false,
      logging: false,
      // The membership condition names workspace_members unqualified.
      extra: { options: `-c search_path=${schema}` },
    });
    await db.initialize();
    const runner = db.createQueryRunner();
    await runner.createSchema(schema, true);
    await runner.release();
    await db.synchronize();
    await db.query(`CREATE TABLE workspace_members (
      id varchar PRIMARY KEY, "workspaceId" varchar NOT NULL,
      "userId" varchar NOT NULL
    )`);
    const adapter = new TransactionalAdapterTypeOrm({
      dataSourceToken: DataSource,
    });
    const txHost = new TransactionHost<TransactionalAdapterTypeOrm>({
      ...adapter.optionsFactory(db),
      connectionName: undefined,
      enableTransactionProxy: false,
      defaultTxOptions: {},
      extraProviderTokens: [],
    });
    assignments = new LocalThreadAssignmentsRepository(
      db.getRepository(ThreadRecord),
      db.getRepository(ThreadSourceAssignmentRecord),
      db.getRepository(ThreadKnowledgeBaseAssignmentRecord),
      {} as ThreadSourceAssignmentMapper,
      txHost,
    );
  }, 30_000);

  beforeEach(async () => {
    owner = randomUUID();
    workspaceId = randomUUID();
    await db.query(
      `INSERT INTO workspace_members (id, "workspaceId", "userId")
       VALUES ($1, $2, $3)`,
      [randomUUID(), workspaceId, owner],
    );
    integrationIds = Array.from({ length: 8 }, () => randomUUID());
    await db
      .getRepository('McpIntegrationRecord')
      .insert(integrationIds.map((integrationId) => ({ id: integrationId })));
  });

  afterAll(async () => {
    if (!db?.isInitialized) return;
    const runner = db.createQueryRunner();
    await runner.dropSchema(schema, true, true);
    await runner.release();
    await db.destroy();
  }, 30_000);

  async function chat(workspace: UUID | null = null): Promise<UUID> {
    const threadId = randomUUID();
    await db
      .getRepository(ThreadRecord)
      .insert({ id: threadId, userId: owner, workspaceId: workspace });
    return threadId;
  }

  const attach = (
    threadId: UUID,
    mcpIntegrationIds: UUID[],
    userId: UUID = owner,
  ) => assignments.addMcpIntegrations({ threadId, userId, mcpIntegrationIds });

  async function attachedIds(threadId: UUID): Promise<UUID[]> {
    const rows = await db.query<{ mcpIntegrationsId: UUID }[]>(
      `SELECT "mcpIntegrationsId" FROM thread_mcp_integrations
       WHERE "threadsId" = $1`,
      [threadId],
    );
    return rows.map((row) => row.mcpIntegrationsId).sort(byId);
  }

  const byId = (a: string, b: string) => a.localeCompare(b);

  it('keeps every integration when several adds to one thread run at once, also of the same integration', async () => {
    const threadId = await chat();

    await Promise.all(
      [...integrationIds, ...integrationIds].map((integrationId) =>
        attach(threadId, [integrationId]),
      ),
    );

    expect(await attachedIds(threadId)).toEqual([...integrationIds].sort(byId));
  });

  it('attaches several integrations in one call and keeps those already attached', async () => {
    const threadId = await chat();
    const [first, second, third] = integrationIds;
    await attach(threadId, [first]);

    await attach(threadId, [first, second, third, second]);

    expect(await attachedIds(threadId)).toEqual(
      [first, second, third].sort(byId),
    );
  });

  it('changes nothing when the integration is already attached', async () => {
    const threadId = await chat();
    await attach(threadId, [integrationIds[0]]);

    await attach(threadId, [integrationIds[0]]);

    expect(await attachedIds(threadId)).toEqual([integrationIds[0]]);
  });

  it("refuses another user's thread and writes nothing", async () => {
    const threadId = await chat();

    await expect(
      attach(threadId, [integrationIds[0]], randomUUID()),
    ).rejects.toBeInstanceOf(ThreadNotFoundError);
    expect(await attachedIds(threadId)).toEqual([]);
  });

  it('refuses a missing thread', async () => {
    await expect(
      attach(randomUUID(), [integrationIds[0]]),
    ).rejects.toBeInstanceOf(ThreadNotFoundError);
  });

  it('writes a workspace chat while its creator is a member, and nothing once they left', async () => {
    const threadId = await chat(workspaceId);
    await attach(threadId, [integrationIds[0]]);

    await db.query(
      `DELETE FROM workspace_members WHERE "workspaceId" = $1 AND "userId" = $2`,
      [workspaceId, owner],
    );

    await expect(attach(threadId, [integrationIds[1]])).rejects.toBeInstanceOf(
      ThreadNotFoundError,
    );
    expect(await attachedIds(threadId)).toEqual([integrationIds[0]]);
  });
});
