import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Every existing usage entry consumed tokens. An entry with an API key was
 * an OpenAI-compatible request; every other entry is chat, including those
 * whose user or API key was deleted since (both IDs empty), which become
 * user entries.
 */
export class BackfillUsageLedgerColumns1796413763155 implements MigrationInterface {
  name = 'BackfillUsageLedgerColumns1796413763155';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "usage" SET "consumption_kind" = 'tokens', "attribution_type" = CASE WHEN "apiKeyId" IS NOT NULL THEN 'api_key'::"public"."usage_attribution_type_enum" ELSE 'user'::"public"."usage_attribution_type_enum" END, "category" = CASE WHEN "apiKeyId" IS NOT NULL THEN 'api'::"public"."usage_category_enum" ELSE 'chat'::"public"."usage_category_enum" END`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // The previous migration's down() requires token counts on every entry
    // again. Entries of other kinds have none, so the revert stops here
    // instead of deleting usage.
    const [{ count }] = (await queryRunner.query(
      `SELECT COUNT(*)::int AS "count" FROM "usage" WHERE "consumption_kind" <> 'tokens'`,
    )) as Array<{ count: number }>;
    if (count > 0) {
      throw new Error(
        `${count} usage entries did not consume tokens; they cannot be represented before this migration`,
      );
    }
  }
}
