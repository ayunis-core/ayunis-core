import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTrialAndNoSubscriptionCreditRefusals1797117925666 implements MigrationInterface {
  name = 'AddTrialAndNoSubscriptionCreditRefusals1797117925666';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."knowledge_base_synced_locations_pausereason_enum" RENAME TO "knowledge_base_synced_locations_pausereason_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."knowledge_base_synced_locations_pausereason_enum" AS ENUM('provider', 'credits', 'trial_credits', 'no_subscription')`,
    );
    await queryRunner.query(
      `ALTER TABLE "knowledge_base_synced_locations" ALTER COLUMN "pauseReason" TYPE "public"."knowledge_base_synced_locations_pausereason_enum" USING "pauseReason"::"text"::"public"."knowledge_base_synced_locations_pausereason_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."knowledge_base_synced_locations_pausereason_enum_old"`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."recording_summaries_failure_enum" RENAME TO "recording_summaries_failure_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."recording_summaries_failure_enum" AS ENUM('NO_SUMMARY_MODEL', 'CREDIT_BUDGET_EXCEEDED', 'CREDIT_LIMIT_EXCEEDED', 'TRIAL_CREDITS_EXHAUSTED', 'NO_ACTIVE_SUBSCRIPTION', 'TRANSCRIPT_TOO_LONG', 'TRANSCRIPT_EMPTY', 'PROVIDER_ERROR', 'SUMMARY_FAILED')`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_summaries" ALTER COLUMN "failure" TYPE "public"."recording_summaries_failure_enum" USING "failure"::"text"::"public"."recording_summaries_failure_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."recording_summaries_failure_enum_old"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Stored new reasons fall back to the closest old one so the type
    // cast below succeeds.
    await queryRunner.query(
      `UPDATE "recording_summaries" SET "failure" = 'CREDIT_BUDGET_EXCEEDED' WHERE "failure" IN ('TRIAL_CREDITS_EXHAUSTED', 'NO_ACTIVE_SUBSCRIPTION')`,
    );
    await queryRunner.query(
      `UPDATE "knowledge_base_synced_locations" SET "pauseReason" = 'credits' WHERE "pauseReason" IN ('trial_credits', 'no_subscription')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."recording_summaries_failure_enum_old" AS ENUM('CREDIT_BUDGET_EXCEEDED', 'CREDIT_LIMIT_EXCEEDED', 'NO_SUMMARY_MODEL', 'PROVIDER_ERROR', 'SUMMARY_FAILED', 'TRANSCRIPT_EMPTY', 'TRANSCRIPT_TOO_LONG')`,
    );
    await queryRunner.query(
      `ALTER TABLE "recording_summaries" ALTER COLUMN "failure" TYPE "public"."recording_summaries_failure_enum_old" USING "failure"::"text"::"public"."recording_summaries_failure_enum_old"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."recording_summaries_failure_enum"`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."recording_summaries_failure_enum_old" RENAME TO "recording_summaries_failure_enum"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."knowledge_base_synced_locations_pausereason_enum_old" AS ENUM('credits', 'provider')`,
    );
    await queryRunner.query(
      `ALTER TABLE "knowledge_base_synced_locations" ALTER COLUMN "pauseReason" TYPE "public"."knowledge_base_synced_locations_pausereason_enum_old" USING "pauseReason"::"text"::"public"."knowledge_base_synced_locations_pausereason_enum_old"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."knowledge_base_synced_locations_pausereason_enum"`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."knowledge_base_synced_locations_pausereason_enum_old" RENAME TO "knowledge_base_synced_locations_pausereason_enum"`,
    );
  }
}
