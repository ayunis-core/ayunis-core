import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFeatureFlagTables1797110378346 implements MigrationInterface {
  name = 'CreateFeatureFlagTables1797110378346';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "platform_feature_flags" ("flag" character varying NOT NULL, "enabled" boolean NOT NULL, CONSTRAINT "PK_46947ac67e25b2df51c3a7b75df" PRIMARY KEY ("flag"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "org_feature_flags" ("orgId" character varying NOT NULL, "flag" character varying NOT NULL, "enabled" boolean NOT NULL, CONSTRAINT "PK_bf9f287a3b2bd63c12c8289051e" PRIMARY KEY ("orgId", "flag"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "org_feature_flags" ADD CONSTRAINT "FK_aad951767c9db9032560ead80aa" FOREIGN KEY ("orgId") REFERENCES "orgs"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "org_feature_flags" DROP CONSTRAINT "FK_aad951767c9db9032560ead80aa"`,
    );
    await queryRunner.query(`DROP TABLE "org_feature_flags"`);
    await queryRunner.query(`DROP TABLE "platform_feature_flags"`);
  }
}
