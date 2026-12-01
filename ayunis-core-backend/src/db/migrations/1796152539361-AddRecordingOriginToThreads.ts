import type { MigrationInterface, QueryRunner } from 'typeorm';

const ORIGIN_CHECKS = [
  [
    'CHK_411d827169b9eda159834c2388',
    `"sourceNotificationId" IS NULL OR "origin" = 'notification'`,
  ],
  [
    'CHK_18f52552eacd5f3a9f0fed1642',
    `"routineId" IS NULL OR "origin" = 'routine'`,
  ],
  [
    'CHK_3a8c4bebdc039f2d9563b6edeb',
    `"sourceReleaseNoteId" IS NULL OR "origin" = 'release_note'`,
  ],
  [
    'CHK_95202e5cfc370ad32a29a0516f',
    `("onboardingStage" IS NOT NULL) = ("origin" = 'onboarding')`,
  ],
  [
    'CHK_49d43ffbc8167e7b126ea73705',
    `("guideFeature" IS NOT NULL) = ("origin" = 'feature_guide')`,
  ],
] as const;

export class AddRecordingOriginToThreads1796152539361 implements MigrationInterface {
  name = 'AddRecordingOriginToThreads1796152539361';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "threads" ADD "sourceRecordingId" character varying`,
    );
    // The origin checks compare with values of the replaced enum type, so they
    // cannot survive the column's type change; they are restored right after.
    await dropOriginChecks(queryRunner);
    await queryRunner.query(
      `ALTER TYPE "public"."threads_origin_enum" RENAME TO "threads_origin_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."threads_origin_enum" AS ENUM('chat', 'routine', 'notification', 'release_note', 'onboarding', 'feature_guide', 'recording')`,
    );
    await queryRunner.query(
      `ALTER TABLE "threads" ALTER COLUMN "origin" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TABLE "threads" ALTER COLUMN "origin" TYPE "public"."threads_origin_enum" USING "origin"::"text"::"public"."threads_origin_enum"`,
    );
    await queryRunner.query(
      `ALTER TABLE "threads" ALTER COLUMN "origin" SET DEFAULT 'chat'`,
    );
    await queryRunner.query(`DROP TYPE "public"."threads_origin_enum_old"`);
    await restoreOriginChecks(queryRunner);
    await queryRunner.query(
      `CREATE INDEX "IDX_67edfde77ba99d70f856a92611" ON "threads" ("sourceRecordingId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "threads" ADD CONSTRAINT "CHK_eefd2d0edc683ab29c928908a6" CHECK ("sourceRecordingId" IS NULL OR "origin" = 'recording')`,
    );
    await queryRunner.query(
      `ALTER TABLE "threads" ADD CONSTRAINT "FK_67edfde77ba99d70f856a92611c" FOREIGN KEY ("sourceRecordingId") REFERENCES "recordings"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "threads" DROP CONSTRAINT "FK_67edfde77ba99d70f856a92611c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "threads" DROP CONSTRAINT "CHK_eefd2d0edc683ab29c928908a6"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_67edfde77ba99d70f856a92611"`,
    );
    // The old enum has no recording kind; recording chats become plain chats.
    await queryRunner.query(
      `UPDATE "threads" SET "origin" = 'chat', "sourceRecordingId" = NULL WHERE "origin" = 'recording'`,
    );
    await dropOriginChecks(queryRunner);
    await queryRunner.query(
      `CREATE TYPE "public"."threads_origin_enum_old" AS ENUM('chat', 'feature_guide', 'notification', 'onboarding', 'release_note', 'routine')`,
    );
    await queryRunner.query(
      `ALTER TABLE "threads" ALTER COLUMN "origin" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TABLE "threads" ALTER COLUMN "origin" TYPE "public"."threads_origin_enum_old" USING "origin"::"text"::"public"."threads_origin_enum_old"`,
    );
    await queryRunner.query(
      `ALTER TABLE "threads" ALTER COLUMN "origin" SET DEFAULT 'chat'`,
    );
    await queryRunner.query(`DROP TYPE "public"."threads_origin_enum"`);
    await queryRunner.query(
      `ALTER TYPE "public"."threads_origin_enum_old" RENAME TO "threads_origin_enum"`,
    );
    await restoreOriginChecks(queryRunner);
    await queryRunner.query(
      `ALTER TABLE "threads" DROP COLUMN "sourceRecordingId"`,
    );
  }
}

async function dropOriginChecks(queryRunner: QueryRunner): Promise<void> {
  for (const [name] of ORIGIN_CHECKS) {
    await queryRunner.query(`ALTER TABLE "threads" DROP CONSTRAINT "${name}"`);
  }
}

async function restoreOriginChecks(queryRunner: QueryRunner): Promise<void> {
  for (const [name, expression] of ORIGIN_CHECKS) {
    await queryRunner.query(
      `ALTER TABLE "threads" ADD CONSTRAINT "${name}" CHECK (${expression})`,
    );
  }
}
