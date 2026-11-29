import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSubjectToNotifications1795956640534 implements MigrationInterface {
  name = 'AddSubjectToNotifications1795956640534';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Existing rows have no subject yet: the default backfills the routine
    // notifications, the update the ones linked to a workspace.
    await queryRunner.query(
      `ALTER TABLE "notifications" ADD "subject" character varying NOT NULL DEFAULT 'routine'`,
    );
    await queryRunner.query(
      `UPDATE "notifications" SET "subject" = 'workspace' WHERE "workspaceId" IS NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ALTER COLUMN "subject" DROP DEFAULT`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_18b817b76b9ccf373e9ebc6601" ON "notifications" ("subject") `,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ADD CONSTRAINT "CHK_7e638835c8d91dfaac2dc930c9" CHECK ("subject" <> 'workspace' OR "workspaceId" IS NOT NULL)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "notifications" DROP CONSTRAINT "CHK_7e638835c8d91dfaac2dc930c9"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_18b817b76b9ccf373e9ebc6601"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" DROP COLUMN "subject"`,
    );
  }
}
