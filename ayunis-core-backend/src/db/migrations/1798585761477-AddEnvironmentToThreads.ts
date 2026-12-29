import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEnvironmentToThreads1798585761477 implements MigrationInterface {
  name = 'AddEnvironmentToThreads1798585761477';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "threads" ADD "environment_id" character varying`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_36db5a1ce7511b45314e0e0280" ON "threads" ("environment_id") WHERE "environment_id" IS NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "threads" ADD CONSTRAINT "FK_5af12db772501f04941450eb459" FOREIGN KEY ("environment_id") REFERENCES "environments"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "threads" DROP CONSTRAINT "FK_5af12db772501f04941450eb459"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_36db5a1ce7511b45314e0e0280"`,
    );
    await queryRunner.query(
      `ALTER TABLE "threads" DROP COLUMN "environment_id"`,
    );
  }
}
