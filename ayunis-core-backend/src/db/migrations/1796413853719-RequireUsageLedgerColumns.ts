import type { MigrationInterface, QueryRunner } from 'typeorm';
import { liftStatementTimeout } from 'src/db/migration-utils/statement-timeout';

export class RequireUsageLedgerColumns1796413853719 implements MigrationInterface {
  name = 'RequireUsageLedgerColumns1796413853719';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const restoreStatementTimeout = await liftStatementTimeout(queryRunner);
    await queryRunner.query(
      `ALTER TABLE "usage" DROP CONSTRAINT "CHK_usage_principal_not_both"`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ALTER COLUMN "attribution_type" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ALTER COLUMN "category" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ALTER COLUMN "consumption_kind" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ADD CONSTRAINT "CHK_51868b30db38b85d3d5e9eeda2" CHECK (CASE WHEN "consumption_kind" = 'pages' THEN "pages" IS NOT NULL ELSE num_nonnulls("pages", "eur_per_page") = 0 END)`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ADD CONSTRAINT "CHK_b42547b956b3824f975e329d74" CHECK (CASE WHEN "consumption_kind" = 'audio' THEN "audio_seconds" IS NOT NULL ELSE num_nonnulls("audio_seconds", "eur_per_audio_minute") = 0 END)`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ADD CONSTRAINT "CHK_b4e73d1a7f556d62be3bf9d885" CHECK (CASE WHEN "consumption_kind" = 'tokens' THEN num_nulls("inputTokens", "outputTokens", "totalTokens") = 0 AND num_nonnulls("eur_per_million_input_tokens", "eur_per_million_output_tokens") <> 1 ELSE num_nonnulls("inputTokens", "outputTokens", "totalTokens", "eur_per_million_input_tokens", "eur_per_million_output_tokens") = 0 END)`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ADD CONSTRAINT "CHK_25c36dcc94ee6498b3a24521b3" CHECK ("consumption_kind" IN ('tokens', 'audio', 'pages'))`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ADD CONSTRAINT "CHK_9e10a2374228073f431f722251" CHECK ("attribution_type" = 'api_key' OR "apiKeyId" IS NULL)`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ADD CONSTRAINT "CHK_691b865ff6870075930a55c560" CHECK ("attribution_type" = 'user' OR "userId" IS NULL)`,
    );
    await restoreStatementTimeout();
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "usage" DROP CONSTRAINT "CHK_691b865ff6870075930a55c560"`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" DROP CONSTRAINT "CHK_9e10a2374228073f431f722251"`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" DROP CONSTRAINT "CHK_25c36dcc94ee6498b3a24521b3"`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" DROP CONSTRAINT "CHK_b4e73d1a7f556d62be3bf9d885"`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" DROP CONSTRAINT "CHK_b42547b956b3824f975e329d74"`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" DROP CONSTRAINT "CHK_51868b30db38b85d3d5e9eeda2"`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ALTER COLUMN "consumption_kind" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ALTER COLUMN "category" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ALTER COLUMN "attribution_type" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ADD CONSTRAINT "CHK_usage_principal_not_both" CHECK ((("userId" IS NULL) OR ("apiKeyId" IS NULL)))`,
    );
  }
}
