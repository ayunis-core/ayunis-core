import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSetupCompletedAtToOrgs1796729635371 implements MigrationInterface {
  name = 'AddSetupCompletedAtToOrgs1796729635371';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "orgs" ADD "setupCompletedAt" TIMESTAMP WITH TIME ZONE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "orgs" DROP COLUMN "setupCompletedAt"`,
    );
  }
}
