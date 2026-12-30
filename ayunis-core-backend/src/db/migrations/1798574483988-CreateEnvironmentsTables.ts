import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEnvironmentsTables1798574483988 implements MigrationInterface {
  name = 'CreateEnvironmentsTables1798574483988';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."environment_assignments_scope_enum" AS ENUM('org', 'team')`,
    );
    await queryRunner.query(
      `CREATE TABLE "environment_assignments" ("id" character varying NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "environment_id" character varying NOT NULL, "scope" "public"."environment_assignments_scope_enum" NOT NULL, "team_id" character varying, CONSTRAINT "CHK_environment_assignments_scope_team" CHECK (("scope" = 'org' AND "team_id" IS NULL) OR ("scope" = 'team' AND "team_id" IS NOT NULL)), CONSTRAINT "PK_2057e6f40024c8a1785c50b71a8" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_1df7e5ae87db51ca722e1c57c2" ON "environment_assignments" ("team_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_5bcbbc6c05b5d08f53d9f75453" ON "environment_assignments" ("environment_id", "team_id") WHERE "scope" = 'team'`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_3a039815d5500540d4b399c098" ON "environment_assignments" ("environment_id") WHERE "scope" = 'org'`,
    );
    await queryRunner.query(
      `CREATE TABLE "environments" ("id" character varying NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "org_id" character varying NOT NULL, "name" character varying(100) NOT NULL, "description" text, "instructions" text, "setup_token_hash" character varying, "setup_token_expires_at" TIMESTAMP WITH TIME ZONE, "credential_hash" character varying, "last_seen_at" TIMESTAMP WITH TIME ZONE, "manifest" jsonb, CONSTRAINT "PK_ec32d12469ec3c2f2f20c4f5e71" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_6af077d013baaac15df9749a8e" ON "environments" ("setup_token_hash") WHERE "setup_token_hash" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_7d09ff001c91bb4542fde614a5" ON "environments" ("credential_hash") WHERE "credential_hash" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_63626ec399369cc30464460209" ON "environments" ("org_id", "name") `,
    );
    await queryRunner.query(
      `ALTER TABLE "environment_assignments" ADD CONSTRAINT "FK_8856e171f5e2d135fd0093664ea" FOREIGN KEY ("environment_id") REFERENCES "environments"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "environment_assignments" ADD CONSTRAINT "FK_1df7e5ae87db51ca722e1c57c20" FOREIGN KEY ("team_id") REFERENCES "teams"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "environments" ADD CONSTRAINT "FK_1d04dec9265ba83231d5959e1bc" FOREIGN KEY ("org_id") REFERENCES "orgs"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "environments" DROP CONSTRAINT "FK_1d04dec9265ba83231d5959e1bc"`,
    );
    await queryRunner.query(
      `ALTER TABLE "environment_assignments" DROP CONSTRAINT "FK_1df7e5ae87db51ca722e1c57c20"`,
    );
    await queryRunner.query(
      `ALTER TABLE "environment_assignments" DROP CONSTRAINT "FK_8856e171f5e2d135fd0093664ea"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_63626ec399369cc30464460209"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_7d09ff001c91bb4542fde614a5"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_6af077d013baaac15df9749a8e"`,
    );
    await queryRunner.query(`DROP TABLE "environments"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_3a039815d5500540d4b399c098"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_5bcbbc6c05b5d08f53d9f75453"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_1df7e5ae87db51ca722e1c57c2"`,
    );
    await queryRunner.query(`DROP TABLE "environment_assignments"`);
    await queryRunner.query(
      `DROP TYPE "public"."environment_assignments_scope_enum"`,
    );
  }
}
