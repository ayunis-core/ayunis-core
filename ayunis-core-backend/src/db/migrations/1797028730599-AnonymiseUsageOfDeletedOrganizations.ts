import type { MigrationInterface, QueryRunner } from 'typeorm';
import { liftStatementTimeout } from 'src/db/migration-utils/statement-timeout';

export class AnonymiseUsageOfDeletedOrganizations1797028730599 implements MigrationInterface {
  name = 'AnonymiseUsageOfDeletedOrganizations1797028730599';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const restoreStatementTimeout = await liftStatementTimeout(queryRunner);
    await queryRunner.query(
      `ALTER TABLE "usage" DROP CONSTRAINT "FK_63052e9cb202de56fd37e3ab5f4"`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ADD "anonymous_organization_id" character varying`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_e9cd121eac67f58b9b51f8eefe"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_a84595aeab2b176022e1ef6b0c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ALTER COLUMN "organizationId" DROP NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_a84595aeab2b176022e1ef6b0c" ON "usage" ("organizationId", "provider", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_e9cd121eac67f58b9b51f8eefe" ON "usage" ("organizationId", "createdAt") `,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ADD CONSTRAINT "CHK_852899aecbc8e7fb2695e67cf4" CHECK (num_nonnulls("organizationId", "anonymous_organization_id") = 1)`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ADD CONSTRAINT "FK_63052e9cb202de56fd37e3ab5f4" FOREIGN KEY ("organizationId") REFERENCES "orgs"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await restoreStatementTimeout();
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "usage" DROP CONSTRAINT "FK_63052e9cb202de56fd37e3ab5f4"`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" DROP CONSTRAINT "CHK_852899aecbc8e7fb2695e67cf4"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_e9cd121eac67f58b9b51f8eefe"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_a84595aeab2b176022e1ef6b0c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ALTER COLUMN "organizationId" SET NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_a84595aeab2b176022e1ef6b0c" ON "usage" ("createdAt", "organizationId", "provider") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_e9cd121eac67f58b9b51f8eefe" ON "usage" ("createdAt", "organizationId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" DROP COLUMN "anonymous_organization_id"`,
    );
    await queryRunner.query(
      `ALTER TABLE "usage" ADD CONSTRAINT "FK_63052e9cb202de56fd37e3ab5f4" FOREIGN KEY ("organizationId") REFERENCES "orgs"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }
}
