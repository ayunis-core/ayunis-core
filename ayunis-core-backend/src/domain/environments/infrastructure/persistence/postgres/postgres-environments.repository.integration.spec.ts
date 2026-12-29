import { randomUUID, type UUID } from 'crypto';
import { DataSource, EntitySchema } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import type { TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { Environment } from 'src/domain/environments/domain/environment.entity';
import { EnvironmentAssignments } from 'src/domain/environments/domain/environment-assignments';
import { EnvironmentAssignmentScope } from 'src/domain/environments/domain/environment-assignment-scope.enum';
import { PostgresEnvironmentsRepository } from 'src/domain/environments/infrastructure/persistence/postgres/postgres-environments.repository';
import { EnvironmentAssignmentRecord } from 'src/domain/environments/infrastructure/persistence/postgres/schema/environment-assignment.record';
import { EnvironmentRecord } from 'src/domain/environments/infrastructure/persistence/postgres/schema/environment.record';
import { OrgRecord } from 'src/iam/orgs/infrastructure/persistence/local/schema/org.record';
import { TeamRecord } from 'src/iam/teams/infrastructure/persistence/local/schema/team.record';

const orgSchema = new EntitySchema<OrgRecord>({
  name: 'OrgRecord',
  target: OrgRecord,
  tableName: 'orgs',
  columns: { id: { type: String, primary: true }, name: { type: String } },
});

const teamSchema = new EntitySchema<TeamRecord>({
  name: 'TeamRecord',
  target: TeamRecord,
  tableName: 'teams',
  columns: {
    id: { type: String, primary: true },
    name: { type: String },
    orgId: { type: String, name: 'org_id' },
  },
  relations: {
    org: {
      type: 'many-to-one',
      target: 'OrgRecord',
      joinColumn: { name: 'org_id' },
      onDelete: 'CASCADE',
    },
  },
});

const environmentSchema = new EntitySchema<EnvironmentRecord>({
  name: 'EnvironmentRecord',
  target: EnvironmentRecord,
  tableName: 'environments',
  columns: {
    id: { type: String, primary: true },
    createdAt: { type: 'timestamp', createDate: true },
    updatedAt: { type: 'timestamp', updateDate: true },
    orgId: { type: String, name: 'org_id' },
    name: { type: String, length: 100 },
    description: { type: 'text', nullable: true },
    instructions: { type: 'text', nullable: true },
    setupTokenHash: { type: String, name: 'setup_token_hash', nullable: true },
    setupTokenExpiresAt: {
      type: 'timestamptz',
      name: 'setup_token_expires_at',
      nullable: true,
    },
    credentialHash: { type: String, name: 'credential_hash', nullable: true },
    lastSeenAt: { type: 'timestamptz', name: 'last_seen_at', nullable: true },
    manifest: { type: 'jsonb', nullable: true },
  },
  indices: [{ columns: ['orgId', 'name'], unique: true }],
  relations: {
    org: {
      type: 'many-to-one',
      target: 'OrgRecord',
      joinColumn: { name: 'org_id' },
      onDelete: 'CASCADE',
    },
    assignments: {
      type: 'one-to-many',
      target: 'EnvironmentAssignmentRecord',
      inverseSide: 'environment',
    },
  },
});

const assignmentSchema = new EntitySchema<EnvironmentAssignmentRecord>({
  name: 'EnvironmentAssignmentRecord',
  target: EnvironmentAssignmentRecord,
  tableName: 'environment_assignments',
  columns: {
    id: { type: String, primary: true },
    createdAt: { type: 'timestamp', createDate: true },
    updatedAt: { type: 'timestamp', updateDate: true },
    environmentId: { type: String, name: 'environment_id' },
    scope: { type: 'enum', enum: EnvironmentAssignmentScope },
    teamId: { type: String, name: 'team_id', nullable: true },
  },
  indices: [
    { columns: ['environmentId'], unique: true, where: `"scope" = 'org'` },
    {
      columns: ['environmentId', 'teamId'],
      unique: true,
      where: `"scope" = 'team'`,
    },
  ],
  relations: {
    environment: {
      type: 'many-to-one',
      target: 'EnvironmentRecord',
      joinColumn: { name: 'environment_id' },
      inverseSide: 'assignments',
      onDelete: 'CASCADE',
    },
    team: {
      type: 'many-to-one',
      target: 'TeamRecord',
      joinColumn: { name: 'team_id' },
      onDelete: 'CASCADE',
    },
  },
});

describe(PostgresEnvironmentsRepository.name, () => {
  let dataSource: DataSource;
  let schemaName: string;
  let repository: PostgresEnvironmentsRepository;

  beforeAll(async () => {
    schemaName = `environments_${randomUUID().replaceAll('-', '')}`;
    dataSource = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      schema: schemaName,
      entities: [orgSchema, teamSchema, environmentSchema, assignmentSchema],
      migrations: [],
      migrationsRun: false,
      logging: false,
    });
    await dataSource.initialize();
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.createSchema(schemaName, true);
    await queryRunner.release();
    await dataSource.synchronize();
    repository = new PostgresEnvironmentsRepository(
      dataSource.getRepository(EnvironmentRecord),
      {
        tx: dataSource.manager,
      } as unknown as TransactionHost<TransactionalAdapterTypeOrm>,
    );
  }, 30_000);

  afterAll(async () => {
    if (!dataSource.isInitialized) return;
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.dropSchema(schemaName, true, true);
    await queryRunner.release();
    await dataSource.destroy();
  }, 30_000);

  async function newOrg(): Promise<UUID> {
    const id = randomUUID();
    await dataSource.getRepository(OrgRecord).insert({ id, name: 'Stadt' });
    return id;
  }

  async function newTeam(orgId: UUID): Promise<UUID> {
    const id = randomUUID();
    await dataSource
      .getRepository(TeamRecord)
      .insert({ id, name: `Team ${id}`, orgId });
    return id;
  }

  async function newEnvironment(
    orgId: UUID,
    assignments: { organization?: boolean; teamIds?: UUID[] } = {},
  ): Promise<Environment> {
    const environment = new Environment({
      orgId,
      name: `Ratsprotokolle ${randomUUID()}`,
    });
    expect((await repository.create(environment)).status).toBe('ok');
    if (assignments.organization || assignments.teamIds?.length) {
      const result = await repository.update(environment.id, orgId, {
        assignments: new EnvironmentAssignments({
          organization: assignments.organization ?? false,
          teamIds: assignments.teamIds ?? [],
        }),
      });
      expect(result.status).toBe('ok');
    }
    return environment;
  }

  const byText = (a: string, b: string) => a.localeCompare(b);
  const ids = (environments: Environment[]) =>
    environments.map((environment) => environment.id).sort(byText);

  describe('findAssigned', () => {
    it("returns the organization's environments assigned to it as a whole or to one of the given teams, nothing else", async () => {
      const orgId = await newOrg();
      const memberTeam = await newTeam(orgId);
      const otherTeam = await newTeam(orgId);
      const orgWide = await newEnvironment(orgId, { organization: true });
      const forMemberTeam = await newEnvironment(orgId, {
        teamIds: [memberTeam],
      });
      await newEnvironment(orgId, { teamIds: [otherTeam] });
      await newEnvironment(orgId);

      const assigned = await repository.findAssigned(orgId, [memberTeam]);

      expect(ids(assigned)).toEqual(ids([orgWide, forMemberTeam]));
    });

    it('returns only organization assignments to a user in no team', async () => {
      const orgId = await newOrg();
      const team = await newTeam(orgId);
      const orgWide = await newEnvironment(orgId, { organization: true });
      await newEnvironment(orgId, { teamIds: [team] });

      expect(ids(await repository.findAssigned(orgId, []))).toEqual([
        orgWide.id,
      ]);
    });

    it("never returns another organization's environment, even an organization-wide one", async () => {
      const orgId = await newOrg();
      const otherOrgId = await newOrg();
      const otherTeam = await newTeam(otherOrgId);
      await newEnvironment(otherOrgId, {
        organization: true,
        teamIds: [otherTeam],
      });

      expect(await repository.findAssigned(orgId, [otherTeam])).toEqual([]);
    });

    it('returns all assignments of a matched environment, not only the matching one', async () => {
      const orgId = await newOrg();
      const teamA = await newTeam(orgId);
      const teamB = await newTeam(orgId);
      await newEnvironment(orgId, { teamIds: [teamA, teamB] });

      const [environment] = await repository.findAssigned(orgId, [teamA]);

      expect([...environment.assignments.teamIds].sort(byText)).toEqual(
        [teamA, teamB].sort(byText),
      );
    });
  });

  describe('update', () => {
    it('replaces the assignments and keeps the fields that were not given', async () => {
      const orgId = await newOrg();
      const teamA = await newTeam(orgId);
      const teamB = await newTeam(orgId);
      const environment = await newEnvironment(orgId, {
        organization: true,
        teamIds: [teamA],
      });

      const result = await repository.update(environment.id, orgId, {
        assignments: new EnvironmentAssignments({
          organization: false,
          teamIds: [teamB],
        }),
      });

      expect(result).toMatchObject({
        status: 'ok',
        environment: {
          name: environment.name,
          assignments: { organization: false, teamIds: [teamB] },
        },
      });
    });

    it("reports another organization's environment as not found and leaves it unchanged", async () => {
      const orgId = await newOrg();
      const otherOrgId = await newOrg();
      const environment = await newEnvironment(otherOrgId, {
        organization: true,
      });

      const result = await repository.update(environment.id, orgId, {
        name: 'Taken over',
        assignments: EnvironmentAssignments.none(),
      });

      expect(result).toEqual({ status: 'not_found' });
      expect(
        await repository.findByIdInOrg(environment.id, otherOrgId),
      ).toMatchObject({
        name: environment.name,
        assignments: { organization: true },
      });
    });

    it('refuses a name the organization already uses and keeps the assignments', async () => {
      const orgId = await newOrg();
      const team = await newTeam(orgId);
      const taken = await newEnvironment(orgId);
      const environment = await newEnvironment(orgId, { teamIds: [team] });

      const result = await repository.update(environment.id, orgId, {
        name: taken.name,
        assignments: EnvironmentAssignments.none(),
      });

      expect(result).toEqual({ status: 'name_taken' });
      expect(
        (await repository.findByIdInOrg(environment.id, orgId))?.assignments
          .teamIds,
      ).toEqual([team]);
    });

    it('reports a team deleted after it was checked and writes nothing', async () => {
      const orgId = await newOrg();
      const environment = await newEnvironment(orgId);

      const result = await repository.update(environment.id, orgId, {
        name: 'Renamed',
        assignments: new EnvironmentAssignments({
          organization: true,
          teamIds: [randomUUID()],
        }),
      });

      expect(result).toEqual({ status: 'team_not_found' });
      expect(
        await repository.findByIdInOrg(environment.id, orgId),
      ).toMatchObject({
        name: environment.name,
        assignments: { organization: false, teamIds: [] },
      });
    });
  });

  it('lets two organizations use the same name', async () => {
    const name = `Akten ${randomUUID()}`;
    const first = new Environment({ orgId: await newOrg(), name });
    const second = new Environment({ orgId: await newOrg(), name });

    expect((await repository.create(first)).status).toBe('ok');
    expect((await repository.create(second)).status).toBe('ok');
    expect(
      (await repository.create(new Environment({ orgId: first.orgId, name })))
        .status,
    ).toBe('name_taken');
  });

  it('replaces the setup token without touching the credential', async () => {
    const orgId = await newOrg();
    const environment = await newEnvironment(orgId);
    await dataSource
      .getRepository(EnvironmentRecord)
      .update(environment.id, { credentialHash: 'credential-hash' });
    const expiresAt = new Date('2027-01-01T00:00:00Z');

    const updated = await repository.replaceSetupToken(environment.id, orgId, {
      hash: 'new-token-hash',
      expiresAt,
    });

    expect(updated).toMatchObject({
      setupTokenHash: 'new-token-hash',
      setupTokenExpiresAt: expiresAt,
      credentialHash: 'credential-hash',
    });
    expect(
      await repository.replaceSetupToken(environment.id, await newOrg(), {
        hash: 'foreign',
        expiresAt,
      }),
    ).toBeNull();
  });

  it("deletes only the organization's own environment", async () => {
    const orgId = await newOrg();
    const environment = await newEnvironment(orgId, { organization: true });

    expect(await repository.delete(environment.id, await newOrg())).toBe(false);
    expect(await repository.delete(environment.id, orgId)).toBe(true);
    expect(await repository.findByIdInOrg(environment.id, orgId)).toBeNull();
    expect(
      await dataSource
        .getRepository(EnvironmentAssignmentRecord)
        .countBy({ environmentId: environment.id }),
    ).toBe(0);
  });

  it("removes a deleted team's assignments and keeps the others", async () => {
    const orgId = await newOrg();
    const team = await newTeam(orgId);
    const environment = await newEnvironment(orgId, {
      organization: true,
      teamIds: [team],
    });

    await dataSource.getRepository(TeamRecord).delete(team);

    expect(
      (await repository.findByIdInOrg(environment.id, orgId))?.assignments,
    ).toMatchObject({ organization: true, teamIds: [] });
  });

  it("deletes the organization's environments with the organization", async () => {
    const orgId = await newOrg();
    const environment = await newEnvironment(orgId, { organization: true });

    await dataSource.getRepository(OrgRecord).delete(orgId);

    expect(
      await dataSource
        .getRepository(EnvironmentRecord)
        .countBy({ id: environment.id }),
    ).toBe(0);
  });
});
