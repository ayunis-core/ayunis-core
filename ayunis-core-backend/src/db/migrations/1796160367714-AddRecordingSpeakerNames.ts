import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRecordingSpeakerNames1796160367714 implements MigrationInterface {
  name = 'AddRecordingSpeakerNames1796160367714';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "recording_speaker_names" ("id" character varying NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "recordingId" character varying NOT NULL, "label" character varying NOT NULL, "name" character varying NOT NULL, CONSTRAINT "UQ_490d33681dba43d73235b69aafb" UNIQUE ("recordingId", "label"), CONSTRAINT "PK_b2e98df93d5533f472dc25aa481" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_speaker_names" ADD CONSTRAINT "FK_e2777588c746fa8bdb1bac83974" FOREIGN KEY ("recordingId") REFERENCES "recordings"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "recording_speaker_names" DROP CONSTRAINT "FK_e2777588c746fa8bdb1bac83974"`,
    );
    await queryRunner.query(`DROP TABLE "recording_speaker_names"`);
  }
}
