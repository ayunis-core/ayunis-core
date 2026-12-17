import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Removes message-count fair use (AYC-2617): the per-user counters and the
 * super admin's tier, image and recording limits. Fair use is now limited by
 * the cost windows, whose `COST_WINDOW_*` keys stay. The keys are deleted by
 * name so that no other key can match.
 */
export class RemoveMessageFairUse1797510222086 implements MigrationInterface {
  name = 'RemoveMessageFairUse1797510222086';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "platform_config" WHERE "key" IN (
        'FAIR_USE_ZERO_LIMIT', 'FAIR_USE_ZERO_WINDOW_MS',
        'FAIR_USE_LOW_LIMIT', 'FAIR_USE_LOW_WINDOW_MS',
        'FAIR_USE_MEDIUM_LIMIT', 'FAIR_USE_MEDIUM_WINDOW_MS',
        'FAIR_USE_HIGH_LIMIT', 'FAIR_USE_HIGH_WINDOW_MS',
        'FAIR_USE_IMAGES_LIMIT', 'FAIR_USE_IMAGES_WINDOW_MS',
        'FAIR_USE_RECORDINGS_LIMIT', 'FAIR_USE_RECORDINGS_WINDOW_MS'
      )`,
    );
    await queryRunner.query(`DROP TABLE "usage_quotas"`);
    await queryRunner.query(`DROP TYPE "public"."usage_quotas_quotatype_enum"`);
  }

  /**
   * Recreates the empty table so the previous release can start again; it
   * reads unset limits as their defaults. Counters and limits are not
   * restored.
   */
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."usage_quotas_quotatype_enum" AS ENUM('FAIR_USE_MESSAGES_LOW', 'FAIR_USE_MESSAGES_MEDIUM', 'FAIR_USE_MESSAGES_HIGH', 'FAIR_USE_IMAGES', 'FAIR_USE_RECORDINGS')`,
    );
    await queryRunner.query(
      `CREATE TABLE "usage_quotas" ("id" character varying NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "userId" character varying NOT NULL, "quotaType" "public"."usage_quotas_quotatype_enum" NOT NULL, "count" integer NOT NULL DEFAULT '0', "windowStartAt" TIMESTAMP NOT NULL, "windowDurationMs" bigint NOT NULL, CONSTRAINT "UQ_394fe814ce4a600f6a083111998" UNIQUE ("userId", "quotaType"), CONSTRAINT "PK_6f12bb43b7afd110c544d3549c4" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_394fe814ce4a600f6a08311199" ON "usage_quotas" ("userId", "quotaType") `,
    );
    await queryRunner.query(
      `ALTER TABLE "usage_quotas" ADD CONSTRAINT "FK_37d7c2fab0e43097c7035472533" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }
}
