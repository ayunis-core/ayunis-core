import { randomUUID, type UUID } from 'crypto';
import { DataSource, EntitySchema } from 'typeorm';
import type { PostgresConnectionOptions } from 'typeorm/driver/postgres/PostgresConnectionOptions';
import 'src/config/env';
import { typeormConfigRaw } from 'src/config/typeorm.config';
import { InviteRecord } from 'src/iam/invites/infrastructure/persistence/local/schema/invite.record';
import { InviteTeamRecord } from 'src/iam/invites/infrastructure/persistence/local/schema/invite-team.record';
import { TeamMemberRecord } from 'src/iam/teams/infrastructure/persistence/local/schema/team-member.record';
import { TeamRecord } from 'src/iam/teams/infrastructure/persistence/local/schema/team.record';
import { UserRole } from 'src/common/context/role.object';
import { UserRecord } from 'src/iam/users/infrastructure/persistence/local/schema/user.record';
import { LocalOrgMembersExportRepository } from './local-org-members-export.repository';

const userSchema = new EntitySchema<UserRecord>({
  name: 'UserRecord',
  target: UserRecord,
  tableName: 'users',
  columns: {
    id: { type: String, primary: true },
    name: { type: String },
    email: { type: String },
    role: { type: String },
    orgId: { type: String },
    lockedAt: { type: 'timestamptz', nullable: true },
  },
});

const inviteSchema = new EntitySchema<InviteRecord>({
  name: 'InviteRecord',
  target: InviteRecord,
  tableName: 'invites',
  columns: {
    id: { type: String, primary: true },
    email: { type: String },
    role: { type: String },
    orgId: { type: String },
    acceptedAt: { type: 'timestamp', nullable: true },
    expiresAt: { type: 'timestamp' },
  },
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
});

const teamMemberSchema = new EntitySchema<TeamMemberRecord>({
  name: 'TeamMemberRecord',
  target: TeamMemberRecord,
  tableName: 'team_members',
  columns: {
    id: { type: String, primary: true },
    teamId: { type: String, name: 'team_id' },
    userId: { type: String, name: 'user_id' },
  },
});

const inviteTeamSchema = new EntitySchema<InviteTeamRecord>({
  name: 'InviteTeamRecord',
  target: InviteTeamRecord,
  tableName: 'invite_teams',
  columns: {
    id: { type: String, primary: true },
    inviteId: { type: String, name: 'invite_id' },
    teamId: { type: String, name: 'team_id' },
  },
});

describe('LocalOrgMembersExportRepository', () => {
  const nextWeek = new Date('2026-12-21T12:00:00.000Z');
  let dataSource: DataSource;
  let schemaName: string;
  let repository: LocalOrgMembersExportRepository;

  beforeAll(async () => {
    schemaName = `ayc2370_export_${randomUUID().replaceAll('-', '')}`;
    dataSource = new DataSource({
      ...(typeormConfigRaw as PostgresConnectionOptions),
      schema: schemaName,
      entities: [
        userSchema,
        inviteSchema,
        teamSchema,
        teamMemberSchema,
        inviteTeamSchema,
      ],
      migrations: [],
      migrationsRun: false,
      logging: false,
    });
    await dataSource.initialize();
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.createSchema(schemaName, true);
    await queryRunner.release();
    await dataSource.synchronize();
    repository = new LocalOrgMembersExportRepository(dataSource);
  });

  afterAll(async () => {
    if (!dataSource.isInitialized) return;
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.dropSchema(schemaName, true, true);
    await queryRunner.release();
    await dataSource.destroy();
  });

  async function insertUser(
    orgId: UUID,
    user: { name: string; email: string; lockedAt?: Date },
  ): Promise<UUID> {
    const id = randomUUID();
    await dataSource.getRepository(UserRecord).insert({
      id,
      name: user.name,
      email: user.email,
      role: UserRole.USER,
      orgId,
      lockedAt: user.lockedAt ?? null,
    });
    return id;
  }

  async function insertInvite(
    orgId: UUID,
    invite: { email: string; acceptedAt?: Date; role?: UserRole },
  ): Promise<UUID> {
    const id = randomUUID();
    await dataSource.getRepository(InviteRecord).insert({
      id,
      email: invite.email,
      role: invite.role ?? UserRole.USER,
      orgId,
      acceptedAt: invite.acceptedAt,
      expiresAt: nextWeek,
    });
    return id;
  }

  async function insertTeam(orgId: UUID, name: string): Promise<UUID> {
    const id = randomUUID();
    await dataSource.getRepository(TeamRecord).insert({ id, name, orgId });
    return id;
  }

  function emailsOf(rows: { kind: string; email: string }[]) {
    return rows.map((row) => `${row.kind}:${row.email}`);
  }

  it('lists only the members and invitations of the requested organization', async () => {
    const orgId = randomUUID();
    const otherOrgId = randomUUID();
    await insertUser(orgId, { name: 'Anna', email: 'anna@willich.de' });
    await insertInvite(orgId, { email: 'ben@willich.de' });
    await insertUser(otherOrgId, { name: 'Carla', email: 'carla@other.de' });
    await insertInvite(otherOrgId, { email: 'dirk@other.de' });

    const rows = await repository.findMembersAndOpenInvites(orgId);

    expect(emailsOf(rows)).toEqual([
      'member:anna@willich.de',
      'invite:ben@willich.de',
    ]);
  });

  it('leaves out an accepted invitation even after an admin changed the member email', async () => {
    const orgId = randomUUID();
    await insertUser(orgId, { name: 'Emil', email: 'emil.neu@willich.de' });
    await insertInvite(orgId, {
      email: 'emil@willich.de',
      acceptedAt: new Date('2026-12-01T09:00:00.000Z'),
    });

    const rows = await repository.findMembersAndOpenInvites(orgId);

    expect(emailsOf(rows)).toEqual(['member:emil.neu@willich.de']);
  });

  it('leaves out an open invitation whose address differs from a member only in letter case', async () => {
    const orgId = randomUUID();
    await insertUser(orgId, { name: 'Frieda', email: 'frieda@willich.de' });
    await insertInvite(orgId, { email: 'Frieda@Willich.de' });

    const rows = await repository.findMembersAndOpenInvites(orgId);

    expect(emailsOf(rows)).toEqual(['member:frieda@willich.de']);
  });

  it('keeps an invitation whose address belongs to a member of another organization', async () => {
    const orgId = randomUUID();
    await insertUser(randomUUID(), {
      name: 'Gustav',
      email: 'gustav@elsewhere.de',
    });
    await insertInvite(orgId, { email: 'gustav@elsewhere.de' });

    const rows = await repository.findMembersAndOpenInvites(orgId);

    expect(emailsOf(rows)).toEqual(['invite:gustav@elsewhere.de']);
  });

  it('reports lock state, expiry, role and sorted team names', async () => {
    const orgId = randomUUID();
    const lockedId = await insertUser(orgId, {
      name: 'Heike',
      email: 'heike@willich.de',
      lockedAt: new Date('2026-12-10T08:00:00.000Z'),
    });
    const inviteId = await insertInvite(orgId, {
      email: 'ingo@willich.de',
      role: UserRole.MANAGER,
    });
    const ordnungsamt = await insertTeam(orgId, 'Ordnungsamt');
    const bauamt = await insertTeam(orgId, 'Bauamt');
    for (const teamId of [ordnungsamt, bauamt]) {
      await dataSource
        .getRepository(TeamMemberRecord)
        .insert({ id: randomUUID(), teamId, userId: lockedId });
    }
    await dataSource
      .getRepository(InviteTeamRecord)
      .insert({ id: randomUUID(), inviteId, teamId: bauamt });

    const rows = await repository.findMembersAndOpenInvites(orgId);

    expect(rows).toEqual([
      {
        kind: 'member',
        name: 'Heike',
        email: 'heike@willich.de',
        role: UserRole.USER,
        teams: ['Bauamt', 'Ordnungsamt'],
        isLocked: true,
      },
      {
        kind: 'invite',
        email: 'ingo@willich.de',
        role: UserRole.MANAGER,
        teams: ['Bauamt'],
        expiresAt: nextWeek,
      },
    ]);
  });
});
