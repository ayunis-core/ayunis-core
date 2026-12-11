import type { MigrationInterface, QueryRunner } from 'typeorm';
import { liftStatementTimeout } from 'src/db/migration-utils/statement-timeout';

export class AddModelNameToUsage1796409165558 implements MigrationInterface {
  name = 'AddModelNameToUsage1796409165558';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const restoreStatementTimeout = await liftStatementTimeout(queryRunner);
    await queryRunner.query(
      `ALTER TABLE "usage" ADD "model_name" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" DROP CONSTRAINT "FK_523206731b52aa6170a99d10bbf"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_793a834c9698af5a7b022d7399"`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ALTER COLUMN "modelId" DROP NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_793a834c9698af5a7b022d7399" ON "usage" ("modelId", "createdAt") `,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ADD CONSTRAINT "FK_523206731b52aa6170a99d10bbf" FOREIGN KEY ("modelId") REFERENCES "models"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await restoreStatementTimeout();
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "usage" DROP CONSTRAINT "FK_523206731b52aa6170a99d10bbf"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_793a834c9698af5a7b022d7399"`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ALTER COLUMN "modelId" SET NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_793a834c9698af5a7b022d7399" ON "usage" ("createdAt", "modelId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ADD CONSTRAINT "FK_523206731b52aa6170a99d10bbf" FOREIGN KEY ("modelId") REFERENCES "models"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(`ALTER TABLE "usage" DROP COLUMN "model_name"`);
  }
}
