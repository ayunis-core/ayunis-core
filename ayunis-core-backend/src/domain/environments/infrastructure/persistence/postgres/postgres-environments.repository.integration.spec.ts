import { randomUUID, type UUID } from 'crypto';
import { DataSource } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import type { TransactionHost } from '@nestjs-cls/transactional';
import type { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { Environment } from 'src/domain/environments/domain/environment.entity';
import { EnvironmentAssignments } from 'src/domain/environments/domain/environment-assignments';
import { EnvironmentConfirmations } from 'src/domain/environments/domain/environment-confirmations';
import { PostgresEnvironmentsRepository } from 'src/domain/environments/infrastructure/persistence/postgres/postgres-environments.repository';
import { EnvironmentRecord } from 'src/domain/environments/infrastructure/persistence/postgres/schema/environment.record';
import { EnvironmentAssignmentRecord } from 'src/domain/environments/infrastructure/persistence/postgres/schema/environment-assignment.record';
import { OrgRecord } from 'src/iam/orgs/infrastructure/persistence/local/schema/org.record';
import { environmentEntitySchemas } from 'src/domain/environments/testing/environment-schemas.fixtures';
import { TeamRecord } from 'src/iam/teams/infrastructure/persistence/local/schema/team.record';

describe(PostgresEnvironmentsRepository.name, () => {
  let dataSource: DataSource;
  let schemaName: string;
  let repository: PostgresEnvironmentsRepository;

  beforeAll(async () => {
    schemaName = `environments_${randomUUID().replaceAll('-', '')}`;
    dataSource = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      schema: schemaName,
      entities: environmentEntitySchemas,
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

    it('stores the confirmations, including tools the environment no longer offers, and keeps them when a later change omits them', async () => {
      const orgId = await newOrg();
      const environment = await newEnvironment(orgId);
      await repository.update(environment.id, orgId, {
        confirmations: new EnvironmentConfirmations({
          fileChanges: false,
          commands: true,
          pluginTools: ['ris_search', 'removed_tool'],
        }),
      });

      const result = await repository.update(environment.id, orgId, {
        name: `Ratsprotokolle ${randomUUID()}`,
      });

      expect(result).toMatchObject({
        status: 'ok',
        environment: {
          confirmations: {
            fileChanges: false,
            commands: true,
            pluginTools: ['removed_tool', 'ris_search'],
          },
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
