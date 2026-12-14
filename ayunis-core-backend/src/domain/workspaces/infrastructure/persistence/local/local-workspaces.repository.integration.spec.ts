import { randomUUID, type UUID } from 'crypto';
import type { DataSource, QueryRunner } from 'typeorm';
import type { WorkspaceSortKey } from 'src/domain/workspaces/application/models/workspace-sort-key.model';
import { UserRole } from 'src/common/context/role.object';
import { LocalWorkspacesRepository } from './local-workspaces.repository';
import { WorkspaceMapper } from './mappers/workspace.mapper';
import { WorkspaceRecord } from './schema/workspace.record';
import {
  createWorkspaceTestDb,
  dropWorkspaceTestDb,
} from './testing/workspace-db.fixtures';

const orgId = randomUUID();
const user = randomUUID();
const stranger = randomUUID();
const PAGE_SIZE = 2;

describe('Workspace list sorting and pagination', () => {
  let db: DataSource;
  let schema: string;
  let runner: QueryRunner;
  let workspaces: LocalWorkspacesRepository;

  beforeAll(async () => {
    ({ db, schema } = await createWorkspaceTestDb('ayc2543'));
  }, 30_000);

  afterAll(() => dropWorkspaceTestDb(db, schema), 30_000);

  beforeEach(async () => {
    runner = db.createQueryRunner();
    await runner.startTransaction();
    await runner.query(`SET LOCAL search_path TO "${schema}"`);
    workspaces = new LocalWorkspacesRepository(
      db.getRepository(WorkspaceRecord),
      {} as never,
      {} as never,
      {} as never,
      new WorkspaceMapper(),
      { tx: runner.manager } as never,
    );
    await runner.query('INSERT INTO users VALUES ($1), ($2)', [user, stranger]);
    const zeta = await insertWorkspace('zeta', '2026-01-01T09:00:00Z', user);
    await insertWorkspace('Alpha', '2026-02-01T09:00:00Z', user);
    await insertWorkspace('beta', '2026-03-01T09:00:00Z', user);
    await insertWorkspace('Gamma', '2026-04-01T09:00:00Z', user);
    await insertWorkspace('delta', '2026-05-01T09:00:00Z', user);
    await insertWorkspace('Aaa fremd', '2026-06-01T09:00:00Z', stranger);
    await runner.query(
      `INSERT INTO threads (id, "userId", "workspaceId", "lastActivityAt")
       VALUES ($1, $2, $3, '2026-07-01T09:00:00Z')`,
      [randomUUID(), user, zeta],
    );
  });

  afterEach(async () => {
    await runner.rollbackTransaction();
    await runner.release();
  });

  async function insertWorkspace(
    name: string,
    createdAt: string,
    member: UUID,
  ): Promise<UUID> {
    const id = randomUUID();
    await runner.query(
      `INSERT INTO workspaces (id, name, icon, color, "orgId", "createdAt", "updatedAt")
       VALUES ($1, $2, 'folder', 'violet', $3, $4, $4)`,
      [id, name, orgId, createdAt],
    );
    await runner.query(
      `INSERT INTO workspace_members (id, "workspaceId", "userId", role)
       VALUES ($1, $2, $3, $4)`,
      [randomUUID(), id, member, UserRole.ADMIN],
    );
    return id;
  }

  /** Walks every page and returns the names in order with each page's total. */
  async function listAllPages(
    sort: WorkspaceSortKey,
    search?: string,
  ): Promise<{ names: string[]; totals: number[] }> {
    const names: string[] = [];
    const totals: number[] = [];
    for (let offset = 0; ; offset += PAGE_SIZE) {
      const page = await workspaces.findAllByUserId(user, {
        sort,
        search,
        limit: PAGE_SIZE,
        offset,
      });
      totals.push(page.total ?? -1);
      names.push(...page.data.map((workspace) => workspace.name));
      if (page.data.length < PAGE_SIZE) return { names, totals };
    }
  }

  it.each<[WorkspaceSortKey, string[]]>([
    ['name', ['Alpha', 'beta', 'delta', 'Gamma', 'zeta']],
    ['createdAt', ['delta', 'Gamma', 'beta', 'Alpha', 'zeta']],
    ['updatedAt', ['zeta', 'delta', 'Gamma', 'beta', 'Alpha']],
  ])(
    'pages through the user’s workspaces sorted by %s without failing the paginated query',
    async (sort, expected) => {
      const { names, totals } = await listAllPages(sort);

      expect(names).toEqual(expected);
      expect(totals).toEqual([5, 5, 5]);
    },
  );

  it('sorts searched workspaces by name and counts only the matches', async () => {
    const { names, totals } = await listAllPages('name', 'TA');

    expect(names).toEqual(['beta', 'delta', 'zeta']);
    expect(totals).toEqual([3, 3]);
  });
});
