import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateReleaseKeynoteViewsTable1795980411602 implements MigrationInterface {
  name = 'CreateReleaseKeynoteViewsTable1795980411602';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "release_keynote_views" ("id" character varying NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "userId" character varying NOT NULL, "keynoteKey" character varying(64) NOT NULL, CONSTRAINT "UQ_ed30e88e354311404c4ab61dd64" UNIQUE ("userId", "keynoteKey"), CONSTRAINT "PK_7f9fb23f1d5963a0bbd6bc28f16" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "release_keynote_views" ADD CONSTRAINT "FK_0e753aad1248e132474ff2a5a6c" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "release_keynote_views" DROP CONSTRAINT "FK_0e753aad1248e132474ff2a5a6c"`,
    );
    await queryRunner.query(`DROP TABLE "release_keynote_views"`);
  }
}
