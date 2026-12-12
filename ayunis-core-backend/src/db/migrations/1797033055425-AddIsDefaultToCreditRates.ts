import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddIsDefaultToCreditRates1797033055425 implements MigrationInterface {
  name = 'AddIsDefaultToCreditRates1797033055425';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "credit_rates" ADD "isDefault" boolean NOT NULL DEFAULT false`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_829e97bc425ce560423c45336d" ON "credit_rates" ("isDefault") WHERE "isDefault"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."IDX_829e97bc425ce560423c45336d"`,
    );
    await queryRunner.query(
      `ALTER TABLE "credit_rates" DROP COLUMN "isDefault"`,
    );
  }
}
