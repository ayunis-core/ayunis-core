import type { MigrationInterface, QueryRunner } from 'typeorm';

export class BackfillOrgSetupCompletedAt1796729635372 implements MigrationInterface {
  name = 'BackfillOrgSetupCompletedAt1796729635372';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "orgs" SET "setupCompletedAt" = now() WHERE "setupCompletedAt" IS NULL`,
    );
  }

  public async down(): Promise<void> {}
}
