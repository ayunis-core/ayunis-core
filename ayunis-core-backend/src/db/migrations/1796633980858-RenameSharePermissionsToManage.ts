import type { MigrationInterface, QueryRunner } from 'typeorm';

const RENAMES: ReadonlyArray<[string, string]> = [
  ['share_skills_with_teams', 'manage_team_skills'],
  ['share_skills_with_org', 'manage_org_skills'],
  ['share_knowledge_bases_with_teams', 'manage_team_knowledge_bases'],
  ['share_knowledge_bases_with_org', 'manage_org_knowledge_bases'],
];

/**
 * Renamed in place rather than through the generated type swap, whose cast
 * fails on the rows still holding the old values; existing grants keep
 * working under their new names.
 */
export class RenameSharePermissionsToManage1796633980858 implements MigrationInterface {
  name = 'RenameSharePermissionsToManage1796633980858';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const [from, to] of RENAMES) {
      await queryRunner.query(
        `ALTER TYPE "public"."role_permissions_permission_enum" RENAME VALUE '${from}' TO '${to}'`,
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const [from, to] of RENAMES) {
      await queryRunner.query(
        `ALTER TYPE "public"."role_permissions_permission_enum" RENAME VALUE '${to}' TO '${from}'`,
      );
    }
  }
}
