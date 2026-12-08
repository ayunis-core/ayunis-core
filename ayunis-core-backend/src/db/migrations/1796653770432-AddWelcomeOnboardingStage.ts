import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddWelcomeOnboardingStage1796653770432 implements MigrationInterface {
  name = 'AddWelcomeOnboardingStage1796653770432';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."threads_onboardingstage_enum" RENAME TO "threads_onboardingstage_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."threads_onboardingstage_enum" AS ENUM('welcome', 'profile', 'first_skill')`,
    );
    await queryRunner.query(
      `ALTER TABLE "threads" ALTER COLUMN "onboardingStage" TYPE "public"."threads_onboardingstage_enum" USING "onboardingStage"::"text"::"public"."threads_onboardingstage_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."threads_onboardingstage_enum_old"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "threads" SET "onboardingStage" = 'profile' WHERE "onboardingStage" = 'welcome'`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."threads_onboardingstage_enum_old" AS ENUM('first_skill', 'profile')`,
    );
    await queryRunner.query(
      `ALTER TABLE "threads" ALTER COLUMN "onboardingStage" TYPE "public"."threads_onboardingstage_enum_old" USING "onboardingStage"::"text"::"public"."threads_onboardingstage_enum_old"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."threads_onboardingstage_enum"`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."threads_onboardingstage_enum_old" RENAME TO "threads_onboardingstage_enum"`,
    );
  }
}
