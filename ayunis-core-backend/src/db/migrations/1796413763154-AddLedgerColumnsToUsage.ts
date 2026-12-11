import type { MigrationInterface, QueryRunner } from 'typeorm';
import { liftStatementTimeout } from 'src/db/migration-utils/statement-timeout';

export class AddLedgerColumnsToUsage1796413763154 implements MigrationInterface {
  name = 'AddLedgerColumnsToUsage1796413763154';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const restoreStatementTimeout = await liftStatementTimeout(queryRunner);
    await queryRunner.query(
      `CREATE TYPE "public"."usage_attribution_type_enum" AS ENUM('user', 'api_key', 'organization')`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ADD "attribution_type" "public"."usage_attribution_type_enum"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."usage_category_enum" AS ENUM('chat', 'recordings', 'document_processing', 'api')`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ADD "category" "public"."usage_category_enum"`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ADD "eur_per_million_input_tokens" numeric(10,6)`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ADD "eur_per_million_output_tokens" numeric(10,6)`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ADD "audio_seconds" numeric(12,3)`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ADD "eur_per_audio_minute" numeric(10,6)`,
    );
    await queryRunner.query(`ALTER TABLE "usage" ADD "pages" integer`);
    await queryRunner.query(
      `ALTER TABLE "usage" ADD "eur_per_page" numeric(10,6)`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ADD "consumption_kind" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ALTER COLUMN "inputTokens" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ALTER COLUMN "outputTokens" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ALTER COLUMN "totalTokens" DROP NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_e74a066e211fc9fedec8de59f6" ON "usage" ("consumption_kind") `,
    );
    await restoreStatementTimeout();
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."IDX_e74a066e211fc9fedec8de59f6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ALTER COLUMN "totalTokens" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ALTER COLUMN "outputTokens" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ALTER COLUMN "inputTokens" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" DROP COLUMN "consumption_kind"`,
    );
    await queryRunner.query(`ALTER TABLE "usage" DROP COLUMN "eur_per_page"`);
    await queryRunner.query(`ALTER TABLE "usage" DROP COLUMN "pages"`);
    await queryRunner.query(
      `ALTER TABLE "usage" DROP COLUMN "eur_per_audio_minute"`,
    );
    await queryRunner.query(`ALTER TABLE "usage" DROP COLUMN "audio_seconds"`);
    await queryRunner.query(
      `ALTER TABLE "usage" DROP COLUMN "eur_per_million_output_tokens"`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" DROP COLUMN "eur_per_million_input_tokens"`,
    );
    await queryRunner.query(`ALTER TABLE "usage" DROP COLUMN "category"`);
    await queryRunner.query(`DROP TYPE "public"."usage_category_enum"`);
    await queryRunner.query(
      `ALTER TABLE "usage" DROP COLUMN "attribution_type"`,
    );
    await queryRunner.query(`DROP TYPE "public"."usage_attribution_type_enum"`);
  }
}
