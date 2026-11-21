import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddLoadedCapabilityIdsToThreads1797110589040 implements MigrationInterface {
  name = 'AddLoadedCapabilityIdsToThreads1797110589040';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "threads" ADD "loaded_capability_ids" text array NOT NULL DEFAULT '{}'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "threads" DROP COLUMN "loaded_capability_ids"`,
    );
  }
}
