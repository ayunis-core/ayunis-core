import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddArtifactDatasets1797421970009 implements MigrationInterface {
  name = 'AddArtifactDatasets1797421970009';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."artifact_datasets_origin_enum" AS ENUM('upload', 'spreadsheet', 'inline')`,
    );
    await queryRunner.query(
      `CREATE TABLE "artifact_datasets" ("id" character varying NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "artifactId" character varying NOT NULL, "name" character varying NOT NULL, "origin" "public"."artifact_datasets_origin_enum" NOT NULL, "columns" jsonb, "rows" jsonb, "spreadsheetArtifactId" character varying, "rowCount" integer, "sizeBytes" integer NOT NULL, CONSTRAINT "UQ_ba3902a08bf6ef14d096c9692ec" UNIQUE ("artifactId", "name"), CONSTRAINT "PK_ae8363c59ffc6248d08973378cb" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_46fd330af7bb4ad89dc8561572" ON "artifact_datasets" ("spreadsheetArtifactId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "artifact_versions" ADD "datasetNames" jsonb`,
    );
    await queryRunner.query(
      `ALTER TABLE "artifact_datasets" ADD CONSTRAINT "FK_cca92ce0e4055c4fa6f3a343fc8" FOREIGN KEY ("artifactId") REFERENCES "artifacts"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "artifact_datasets" ADD CONSTRAINT "FK_46fd330af7bb4ad89dc85615723" FOREIGN KEY ("spreadsheetArtifactId") REFERENCES "artifacts"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "artifact_datasets" DROP CONSTRAINT "FK_46fd330af7bb4ad89dc85615723"`,
    );
    await queryRunner.query(
      `ALTER TABLE "artifact_datasets" DROP CONSTRAINT "FK_cca92ce0e4055c4fa6f3a343fc8"`,
    );
    await queryRunner.query(
      `ALTER TABLE "artifact_versions" DROP COLUMN "datasetNames"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_46fd330af7bb4ad89dc8561572"`,
    );
    await queryRunner.query(`DROP TABLE "artifact_datasets"`);
    await queryRunner.query(
      `DROP TYPE "public"."artifact_datasets_origin_enum"`,
    );
  }
}
