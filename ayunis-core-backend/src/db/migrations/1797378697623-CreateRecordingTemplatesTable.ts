import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateRecordingTemplatesTable1797378697623 implements MigrationInterface {
  name = 'CreateRecordingTemplatesTable1797378697623';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "recording_templates" ("id" character varying NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "name" character varying(100) NOT NULL, "instructions" text NOT NULL, "orgId" character varying NOT NULL, "userId" character varying, "workspaceId" character varying, "teamId" character varying, "isOrgOwned" boolean NOT NULL DEFAULT false, CONSTRAINT "CHK_recording_templates_single_owner" CHECK (num_nonnulls("userId", "workspaceId", "teamId") + "isOrgOwned"::int = 1), CONSTRAINT "PK_11ce4e046e81d2db3a815b5bc36" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_5b5b5f087bac01f8bf7a75981f" ON "recording_templates" ("orgId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_fae465495c335f3f4bfb208f9a" ON "recording_templates" ("userId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_c74d87c5ea2e5f62e445d0cae0" ON "recording_templates" ("workspaceId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_2fe315a3aa5ae5ea6fa48849a1" ON "recording_templates" ("teamId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_templates" ADD CONSTRAINT "FK_5b5b5f087bac01f8bf7a75981f0" FOREIGN KEY ("orgId") REFERENCES "orgs"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_templates" ADD CONSTRAINT "FK_fae465495c335f3f4bfb208f9a1" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_templates" ADD CONSTRAINT "FK_c74d87c5ea2e5f62e445d0cae08" FOREIGN KEY ("workspaceId") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_templates" ADD CONSTRAINT "FK_2fe315a3aa5ae5ea6fa48849a12" FOREIGN KEY ("teamId") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "recording_templates" DROP CONSTRAINT "FK_2fe315a3aa5ae5ea6fa48849a12"`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_templates" DROP CONSTRAINT "FK_c74d87c5ea2e5f62e445d0cae08"`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_templates" DROP CONSTRAINT "FK_fae465495c335f3f4bfb208f9a1"`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_templates" DROP CONSTRAINT "FK_5b5b5f087bac01f8bf7a75981f0"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_2fe315a3aa5ae5ea6fa48849a1"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_c74d87c5ea2e5f62e445d0cae0"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_fae465495c335f3f4bfb208f9a"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_5b5b5f087bac01f8bf7a75981f"`,
    );
    await queryRunner.query(`DROP TABLE "recording_templates"`);
  }
}
