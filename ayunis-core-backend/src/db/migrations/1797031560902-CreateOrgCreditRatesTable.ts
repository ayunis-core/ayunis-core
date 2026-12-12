import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateOrgCreditRatesTable1797031560902 implements MigrationInterface {
  name = 'CreateOrgCreditRatesTable1797031560902';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "org_credit_rates" ("orgId" character varying NOT NULL, "creditRateId" character varying NOT NULL, CONSTRAINT "PK_93702980ee3560298e35bb2e33c" PRIMARY KEY ("orgId"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "org_credit_rates" ADD CONSTRAINT "FK_93702980ee3560298e35bb2e33c" FOREIGN KEY ("orgId") REFERENCES "orgs"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "org_credit_rates" ADD CONSTRAINT "FK_3d39cd9a7603bb0d6c12d27390f" FOREIGN KEY ("creditRateId") REFERENCES "credit_rates"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "org_credit_rates" DROP CONSTRAINT "FK_3d39cd9a7603bb0d6c12d27390f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "org_credit_rates" DROP CONSTRAINT "FK_93702980ee3560298e35bb2e33c"`,
    );
    await queryRunner.query(`DROP TABLE "org_credit_rates"`);
  }
}
