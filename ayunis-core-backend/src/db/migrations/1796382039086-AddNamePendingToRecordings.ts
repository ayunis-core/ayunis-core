import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddNamePendingToRecordings1796382039086 implements MigrationInterface {
  name = 'AddNamePendingToRecordings1796382039086';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "recordings" ADD "namePending" boolean NOT NULL DEFAULT false`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "recordings" DROP COLUMN "namePending"`,
    );
  }
}
