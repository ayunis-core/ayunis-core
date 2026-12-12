import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Trials count credits instead of messages (AYC-2511). A trial with messages
 * left gets the full default allowance, counted from now; a used-up trial
 * gets none. Trials of organizations that ever had a started subscription
 * need no change: the application derives them as ended.
 */
export class ReplaceTrialMessagesWithCredits1797114335859 implements MigrationInterface {
  name = 'ReplaceTrialMessagesWithCredits1797114335859';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "trials" ADD "creditAllowance" numeric(16,2)`,
    );
    await queryRunner.query(
      `ALTER TABLE "trials" ADD "countingSince" TIMESTAMP`,
    );
    await queryRunner.query(
      `UPDATE "trials" SET "creditAllowance" = CASE WHEN "messagesSent" < "maxMessages" THEN 15000000 ELSE 0 END, "countingSince" = now()`,
    );
    await queryRunner.query(
      `ALTER TABLE "trials" ALTER COLUMN "creditAllowance" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "trials" ALTER COLUMN "countingSince" SET NOT NULL`,
    );
    await queryRunner.query(`ALTER TABLE "trials" DROP COLUMN "messagesSent"`);
    await queryRunner.query(`ALTER TABLE "trials" DROP COLUMN "maxMessages"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "trials" ADD "messagesSent" integer NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(`ALTER TABLE "trials" ADD "maxMessages" integer`);
    // Message counts are not recoverable: a trial with an allowance gets the
    // previous default of 50 messages, unused; any other trial stays used up.
    await queryRunner.query(
      `UPDATE "trials" SET "maxMessages" = CASE WHEN "creditAllowance" > 0 THEN 50 ELSE 0 END`,
    );
    await queryRunner.query(
      `ALTER TABLE "trials" ALTER COLUMN "maxMessages" SET NOT NULL`,
    );
    await queryRunner.query(`ALTER TABLE "trials" DROP COLUMN "countingSince"`);
    await queryRunner.query(
      `ALTER TABLE "trials" DROP COLUMN "creditAllowance"`,
    );
  }
}
