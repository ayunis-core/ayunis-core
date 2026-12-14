import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { DataSource, EntityTarget, ObjectLiteral } from 'typeorm';
import {
  OrgMembersExportRepository,
  OrgMembersExportRow,
} from 'src/iam/users/application/ports/org-members-export.repository.port';
import { InviteRecord } from 'src/iam/invites/infrastructure/persistence/local/schema/invite.record';
import { InviteTeamRecord } from 'src/iam/invites/infrastructure/persistence/local/schema/invite-team.record';
import { TeamMemberRecord } from 'src/iam/teams/infrastructure/persistence/local/schema/team-member.record';
import { TeamRecord } from 'src/iam/teams/infrastructure/persistence/local/schema/team.record';
import type { UserRole } from 'src/common/context/role.object';
import { UserRecord } from './schema/user.record';

interface RawRow {
  kind: 'member' | 'invite';
  name: string | null;
  email: string;
  role: UserRole;
  teams: string[];
  isLocked: boolean | null;
  expiresAt: Date | null;
}

@Injectable()
export class LocalOrgMembersExportRepository implements OrgMembersExportRepository {
  constructor(private readonly dataSource: DataSource) {}

  async findMembersAndOpenInvites(orgId: UUID): Promise<OrgMembersExportRow[]> {
    const users = this.table(UserRecord);
    const invites = this.table(InviteRecord);
    const inviteTeams = this.table(InviteTeamRecord);
    const teamMembers = this.table(TeamMemberRecord);
    const teams = this.table(TeamRecord);

    // One statement, so an invitation accepted while the export runs shows up
    // either as the invitation or as the member, never as both.
    const rows: RawRow[] = await this.dataSource.query(
      `SELECT * FROM (
         SELECT 'member' AS "kind", u."name", u."email", u."role"::text AS "role",
                ARRAY(SELECT t."name" FROM ${teamMembers} tm
                      JOIN ${teams} t ON t."id" = tm."team_id"
                      WHERE tm."user_id" = u."id" ORDER BY t."name") AS "teams",
                u."lockedAt" IS NOT NULL AS "isLocked", NULL AS "expiresAt"
         FROM ${users} u
         WHERE u."orgId" = $1
         UNION ALL
         SELECT 'invite', NULL, i."email", i."role"::text,
                ARRAY(SELECT t."name" FROM ${inviteTeams} it
                      JOIN ${teams} t ON t."id" = it."team_id"
                      WHERE it."invite_id" = i."id" ORDER BY t."name"),
                NULL, i."expiresAt"
         FROM ${invites} i
         WHERE i."orgId" = $1
           AND i."acceptedAt" IS NULL
           AND NOT EXISTS (
             SELECT 1 FROM ${users} m
             WHERE m."orgId" = $1 AND LOWER(m."email") = LOWER(i."email")
           )
       ) AS "entry"
       ORDER BY "entry"."kind" = 'invite', "entry"."name", "entry"."email"`,
      [orgId],
    );

    return rows.map(toExportRow);
  }

  private table(record: EntityTarget<ObjectLiteral>): string {
    const { schema, tableName } = this.dataSource.getMetadata(record);
    return [schema, tableName]
      .filter((part): part is string => Boolean(part))
      .map((part) => this.dataSource.driver.escape(part))
      .join('.');
  }
}

function toExportRow(row: RawRow): OrgMembersExportRow {
  if (row.kind === 'member') {
    return {
      kind: 'member',
      name: row.name ?? '',
      email: row.email,
      role: row.role,
      teams: row.teams,
      isLocked: row.isLocked === true,
    };
  }
  return {
    kind: 'invite',
    email: row.email,
    role: row.role,
    teams: row.teams,
    expiresAt: row.expiresAt as Date,
  };
}
