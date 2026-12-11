import type { MigrationInterface, QueryRunner } from 'typeorm';
import { liftStatementTimeout } from 'src/db/migration-utils/statement-timeout';

/**
 * Copies the provider and name of the catalog model each usage entry
 * references onto the entry, so the next migration can drop `modelId`.
 */
export class BackfillUsageModelName1796409165559 implements MigrationInterface {
  name = 'BackfillUsageModelName1796409165559';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const restoreStatementTimeout = await liftStatementTimeout(queryRunner);
    await queryRunner.query(
      `UPDATE "usage" SET "model_name" = "models"."name", "provider" = "models"."provider"::text::"public"."usage_provider_enum" FROM "models" WHERE "models"."id" = "usage"."modelId"`,
    );
    await restoreStatementTimeout();
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // The previous migration's down() requires every entry to reference a
    // catalog model again. Entries whose model has since been deleted cannot,
    // so the revert stops here instead of deleting usage.
    await queryRunner.query(
      `UPDATE "usage" SET "modelId" = "models"."id" FROM "models" WHERE "models"."name" = "usage"."model_name" AND "models"."provider"::text = "usage"."provider"::text`,
    );
    const [{ count }] = (await queryRunner.query(
      `SELECT COUNT(*)::int AS "count" FROM "usage" WHERE "modelId" IS NULL`,
    )) as Array<{ count: number }>;
    if (count > 0) {
      throw new Error(
        `${count} usage entries reference models that are no longer in the catalog; restore those models (same provider and name) before reverting`,
      );
    }
  }
}
