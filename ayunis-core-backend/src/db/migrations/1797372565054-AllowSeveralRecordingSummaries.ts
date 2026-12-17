import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AllowSeveralRecordingSummaries1797372565054 implements MigrationInterface {
  name = 'AllowSeveralRecordingSummaries1797372565054';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "recording_summaries" ADD "builtInTemplate" boolean NOT NULL DEFAULT false`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_summaries" ADD "createdWithRecording" boolean NOT NULL DEFAULT false`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_summaries" DROP CONSTRAINT "FK_f2945d48b45daf43771170504db"`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_summaries" DROP CONSTRAINT "REL_f2945d48b45daf43771170504d"`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_f2945d48b45daf43771170504d" ON "recording_summaries" ("recordingId") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_c8b4aa0c80226b7aaf3cf60927" ON "recording_summaries" ("recordingId") WHERE "createdWithRecording"`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_c5ee24802b9c0837e21edaad02" ON "recording_summaries" ("recordingId") WHERE "builtInTemplate"`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_summaries" ADD CONSTRAINT "FK_f2945d48b45daf43771170504db" FOREIGN KEY ("recordingId") REFERENCES "recordings"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "recording_summaries" DROP CONSTRAINT "FK_f2945d48b45daf43771170504db"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_c5ee24802b9c0837e21edaad02"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_c8b4aa0c80226b7aaf3cf60927"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_f2945d48b45daf43771170504d"`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_summaries" ADD CONSTRAINT "REL_f2945d48b45daf43771170504d" UNIQUE ("recordingId")`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_summaries" ADD CONSTRAINT "FK_f2945d48b45daf43771170504db" FOREIGN KEY ("recordingId") REFERENCES "recordings"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_summaries" DROP COLUMN "createdWithRecording"`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_summaries" DROP COLUMN "builtInTemplate"`,
    );
  }
}
