import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSuggestedToRecordingSpeakerNames1796382813513 implements MigrationInterface {
  name = 'AddSuggestedToRecordingSpeakerNames1796382813513';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "recording_speaker_names" ADD "suggested" boolean NOT NULL DEFAULT false`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "recording_speaker_names" DROP COLUMN "suggested"`,
    );
  }
}
