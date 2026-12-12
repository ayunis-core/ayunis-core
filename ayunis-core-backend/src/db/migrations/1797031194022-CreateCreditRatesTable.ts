import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateCreditRatesTable1797031194022 implements MigrationInterface {
  name = 'CreateCreditRatesTable1797031194022';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "credit_rates" ("id" character varying NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "name" character varying(100) NOT NULL, "creditsPerEuro" numeric(16,2) NOT NULL, CONSTRAINT "UQ_4275191b7be1f099f65e9e4578b" UNIQUE ("name"), CONSTRAINT "CHK_34dd5a2415e33a078c96112f2d" CHECK ("creditsPerEuro" > 0), CONSTRAINT "PK_f588c0ac59ba6429723045170c0" PRIMARY KEY ("id"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "credit_rates"`);
  }
}
