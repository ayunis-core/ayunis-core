import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSyncedLocationPauseReason1796462437759 implements MigrationInterface {
  name = 'AddSyncedLocationPauseReason1796462437759';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."knowledge_base_synced_locations_pausereason_enum" AS ENUM('provider', 'credits')`,
    );
    await queryRunner.query(
      `ALTER TABLE "knowledge_base_synced_locations" ADD "pauseReason" "public"."knowledge_base_synced_locations_pausereason_enum"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "knowledge_base_synced_locations" DROP COLUMN "pauseReason"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."knowledge_base_synced_locations_pausereason_enum"`,
    );
  }
}
