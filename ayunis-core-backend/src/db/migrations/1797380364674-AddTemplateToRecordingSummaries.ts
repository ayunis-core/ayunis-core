import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTemplateToRecordingSummaries1797380364674 implements MigrationInterface {
  name = 'AddTemplateToRecordingSummaries1797380364674';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "recording_summaries" ADD "templateId" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_summaries" ADD "templateName" character varying(100)`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_summaries" ADD "templateInstructions" text`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_fac597d851a86ccc1e50db4372" ON "recording_summaries" ("templateId") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_6eac27b7c9f887ef5bd99c4504" ON "recording_summaries" ("recordingId", "templateId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_summaries" ADD CONSTRAINT "CHK_078e1fd9a4b842bafee30030da" CHECK (("builtInTemplate" AND "templateId" IS NULL AND "templateName" IS NULL AND "templateInstructions" IS NULL) OR (NOT "builtInTemplate" AND "templateName" IS NOT NULL AND "templateInstructions" IS NOT NULL))`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_summaries" ADD CONSTRAINT "FK_fac597d851a86ccc1e50db4372f" FOREIGN KEY ("templateId") REFERENCES "recording_templates"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "recording_summaries" DROP CONSTRAINT "FK_fac597d851a86ccc1e50db4372f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_summaries" DROP CONSTRAINT "CHK_078e1fd9a4b842bafee30030da"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_6eac27b7c9f887ef5bd99c4504"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_fac597d851a86ccc1e50db4372"`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_summaries" DROP COLUMN "templateInstructions"`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_summaries" DROP COLUMN "templateName"`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_summaries" DROP COLUMN "templateId"`,
    );
  }
}
