import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddVimeoAndSupercutMediaTypes1796026781484 implements MigrationInterface {
  name = 'AddVimeoAndSupercutMediaTypes1796026781484';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "release_notes" DROP CONSTRAINT "CHK_8515170a1bc7be5db0d7603f33"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" DROP CONSTRAINT "CHK_0dad12e6aba452adaa9d3eab95"`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."release_notes_mediatype_enum" RENAME TO "release_notes_mediatype_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."release_notes_mediatype_enum" AS ENUM('image', 'loom', 'vimeo', 'supercut')`,
    );
    await queryRunner.query(
      `ALTER TABLE "release_notes" ALTER COLUMN "mediaType" TYPE "public"."release_notes_mediatype_enum" USING "mediaType"::"text"::"public"."release_notes_mediatype_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."release_notes_mediatype_enum_old"`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."notifications_mediatype_enum" RENAME TO "notifications_mediatype_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."notifications_mediatype_enum" AS ENUM('image', 'loom', 'vimeo', 'supercut')`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ALTER COLUMN "mediaType" TYPE "public"."notifications_mediatype_enum" USING "mediaType"::"text"::"public"."notifications_mediatype_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."notifications_mediatype_enum_old"`,
    );
    await queryRunner.query(
      `ALTER TABLE "release_notes" ADD CONSTRAINT "CHK_d6df30df6a3305f5f1745f6026" CHECK (("mediaType" IS NULL AND "mediaUrl" IS NULL AND "mediaStorageKey" IS NULL AND "mediaContentType" IS NULL) OR ("mediaType" IN ('loom', 'vimeo', 'supercut') AND "mediaUrl" IS NOT NULL AND "mediaStorageKey" IS NULL AND "mediaContentType" IS NULL) OR ("mediaType" = 'image' AND "mediaUrl" IS NULL AND "mediaStorageKey" IS NOT NULL AND "mediaContentType" IS NOT NULL))`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ADD CONSTRAINT "CHK_1021ce36aeffd043f9a1aea26b" CHECK (("mediaType" IS NULL AND "mediaUrl" IS NULL AND "mediaStorageKey" IS NULL AND "mediaContentType" IS NULL) OR ("mediaType" IN ('loom', 'vimeo', 'supercut') AND "mediaUrl" IS NOT NULL AND "mediaStorageKey" IS NULL AND "mediaContentType" IS NULL) OR ("mediaType" = 'image' AND "mediaUrl" IS NULL AND "mediaStorageKey" IS NOT NULL AND "mediaContentType" IS NOT NULL))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "notifications" DROP CONSTRAINT "CHK_1021ce36aeffd043f9a1aea26b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "release_notes" DROP CONSTRAINT "CHK_d6df30df6a3305f5f1745f6026"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."notifications_mediatype_enum_old" AS ENUM('image', 'loom')`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ALTER COLUMN "mediaType" TYPE "public"."notifications_mediatype_enum_old" USING "mediaType"::"text"::"public"."notifications_mediatype_enum_old"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."notifications_mediatype_enum"`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."notifications_mediatype_enum_old" RENAME TO "notifications_mediatype_enum"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."release_notes_mediatype_enum_old" AS ENUM('image', 'loom')`,
    );
    await queryRunner.query(
      `ALTER TABLE "release_notes" ALTER COLUMN "mediaType" TYPE "public"."release_notes_mediatype_enum_old" USING "mediaType"::"text"::"public"."release_notes_mediatype_enum_old"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."release_notes_mediatype_enum"`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."release_notes_mediatype_enum_old" RENAME TO "release_notes_mediatype_enum"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ADD CONSTRAINT "CHK_0dad12e6aba452adaa9d3eab95" CHECK (((("mediaType" IS NULL) AND ("mediaUrl" IS NULL) AND ("mediaStorageKey" IS NULL) AND ("mediaContentType" IS NULL)) OR (("mediaType" = 'loom'::notifications_mediatype_enum) AND ("mediaUrl" IS NOT NULL) AND ("mediaStorageKey" IS NULL) AND ("mediaContentType" IS NULL)) OR (("mediaType" = 'image'::notifications_mediatype_enum) AND ("mediaUrl" IS NULL) AND ("mediaStorageKey" IS NOT NULL) AND ("mediaContentType" IS NOT NULL))))`,
    );
    await queryRunner.query(
      `ALTER TABLE "release_notes" ADD CONSTRAINT "CHK_8515170a1bc7be5db0d7603f33" CHECK (((("mediaType" IS NULL) AND ("mediaUrl" IS NULL) AND ("mediaStorageKey" IS NULL) AND ("mediaContentType" IS NULL)) OR (("mediaType" = 'loom'::release_notes_mediatype_enum) AND ("mediaUrl" IS NOT NULL) AND ("mediaStorageKey" IS NULL) AND ("mediaContentType" IS NULL)) OR (("mediaType" = 'image'::release_notes_mediatype_enum) AND ("mediaUrl" IS NULL) AND ("mediaStorageKey" IS NOT NULL) AND ("mediaContentType" IS NOT NULL))))`,
    );
  }
}
