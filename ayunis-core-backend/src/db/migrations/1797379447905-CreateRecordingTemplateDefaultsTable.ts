import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateRecordingTemplateDefaultsTable1797379447905 implements MigrationInterface {
  name = 'CreateRecordingTemplateDefaultsTable1797379447905';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "recording_template_defaults" ("id" character varying NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "orgId" character varying NOT NULL, "userId" character varying, "workspaceId" character varying, "teamId" character varying, "isOrgOwned" boolean NOT NULL DEFAULT false, "templateId" character varying, CONSTRAINT "CHK_recording_template_defaults_single_owner" CHECK (num_nonnulls("userId", "workspaceId", "teamId") + "isOrgOwned"::int = 1), CONSTRAINT "PK_ad28875fad042198b8d9f5bb1c2" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_888275a98912686d35d54b2d0c" ON "recording_template_defaults" ("templateId") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_6174843f4fe707c5f20f9ddf6e" ON "recording_template_defaults" ("orgId") WHERE "isOrgOwned" = true`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_b4cef0ecbcdd708f73f324af11" ON "recording_template_defaults" ("teamId") WHERE "teamId" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_c41caa6d63d671e7e58a0732f5" ON "recording_template_defaults" ("workspaceId") WHERE "workspaceId" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_9caec85a8fe1ac874a3620ec2b" ON "recording_template_defaults" ("userId") WHERE "userId" IS NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_template_defaults" ADD CONSTRAINT "FK_722a031c16f84bed0894f5fb5af" FOREIGN KEY ("orgId") REFERENCES "orgs"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_template_defaults" ADD CONSTRAINT "FK_6bb17c03d5e0daf090285e8392b" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_template_defaults" ADD CONSTRAINT "FK_4e84d2d16c5b03ea11d03843c55" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_template_defaults" ADD CONSTRAINT "FK_af459d3732d5d811cf7abcdc2b3" FOREIGN KEY ("teamId") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_template_defaults" ADD CONSTRAINT "FK_888275a98912686d35d54b2d0cb" FOREIGN KEY ("templateId") REFERENCES "recording_templates"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "recording_template_defaults" DROP CONSTRAINT "FK_888275a98912686d35d54b2d0cb"`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_template_defaults" DROP CONSTRAINT "FK_af459d3732d5d811cf7abcdc2b3"`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_template_defaults" DROP CONSTRAINT "FK_4e84d2d16c5b03ea11d03843c55"`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_template_defaults" DROP CONSTRAINT "FK_6bb17c03d5e0daf090285e8392b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_template_defaults" DROP CONSTRAINT "FK_722a031c16f84bed0894f5fb5af"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_9caec85a8fe1ac874a3620ec2b"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_c41caa6d63d671e7e58a0732f5"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_b4cef0ecbcdd708f73f324af11"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_6174843f4fe707c5f20f9ddf6e"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_888275a98912686d35d54b2d0c"`,
    );
    await queryRunner.query(`DROP TABLE "recording_template_defaults"`);
  }
}
