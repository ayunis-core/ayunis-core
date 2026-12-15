import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSkillTeamIntegrationNotifications1797373894545 implements MigrationInterface {
  name = 'AddSkillTeamIntegrationNotifications1797373894545';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "notifications" ADD "skillId" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ADD "teamId" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ADD "mcpIntegrationId" character varying`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_7faf169c13453039185da3f27c" ON "notifications" ("skillId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_615755db1fa4a5747e6ef2f3d4" ON "notifications" ("teamId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_96559d558bf963ff9033ce5cdc" ON "notifications" ("mcpIntegrationId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ADD CONSTRAINT "CHK_5d2d4473ef160408f6fbfe146b" CHECK ("subject" <> 'integration' OR "mcpIntegrationId" IS NOT NULL)`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ADD CONSTRAINT "CHK_db1c9afec3d7993f514cdc5703" CHECK ("subject" <> 'team' OR "teamId" IS NOT NULL)`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ADD CONSTRAINT "CHK_08983ac544abc921e2c3408a15" CHECK ("subject" <> 'skill' OR "skillId" IS NOT NULL)`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ADD CONSTRAINT "FK_7faf169c13453039185da3f27ce" FOREIGN KEY ("skillId") REFERENCES "skills"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ADD CONSTRAINT "FK_615755db1fa4a5747e6ef2f3d43" FOREIGN KEY ("teamId") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ADD CONSTRAINT "FK_96559d558bf963ff9033ce5cdc9" FOREIGN KEY ("mcpIntegrationId") REFERENCES "mcp_integrations"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "notifications" DROP CONSTRAINT "FK_96559d558bf963ff9033ce5cdc9"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" DROP CONSTRAINT "FK_615755db1fa4a5747e6ef2f3d43"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" DROP CONSTRAINT "FK_7faf169c13453039185da3f27ce"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" DROP CONSTRAINT "CHK_08983ac544abc921e2c3408a15"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" DROP CONSTRAINT "CHK_db1c9afec3d7993f514cdc5703"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" DROP CONSTRAINT "CHK_5d2d4473ef160408f6fbfe146b"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_96559d558bf963ff9033ce5cdc"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_615755db1fa4a5747e6ef2f3d4"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_7faf169c13453039185da3f27c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" DROP COLUMN "mcpIntegrationId"`,
    );
    await queryRunner.query(`ALTER TABLE "notifications" DROP COLUMN "teamId"`);
    await queryRunner.query(
      `ALTER TABLE "notifications" DROP COLUMN "skillId"`,
    );
  }
}
