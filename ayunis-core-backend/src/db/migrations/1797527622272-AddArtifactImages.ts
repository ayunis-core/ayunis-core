import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddArtifactImages1797527622272 implements MigrationInterface {
  name = 'AddArtifactImages1797527622272';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "artifact_images" ("id" character varying NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "artifactId" character varying NOT NULL, "name" character varying NOT NULL, "contentType" character varying NOT NULL, "sizeBytes" integer NOT NULL, "storageKey" character varying NOT NULL, CONSTRAINT "UQ_e695df5a4e9712d28e8f3c33848" UNIQUE ("artifactId", "name"), CONSTRAINT "PK_18e63cffada753fa0b9e20523ab" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "artifact_images" ADD CONSTRAINT "FK_442de772aa43bc892f6fae28828" FOREIGN KEY ("artifactId") REFERENCES "artifacts"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "artifact_images" DROP CONSTRAINT "FK_442de772aa43bc892f6fae28828"`,
    );
    await queryRunner.query(`DROP TABLE "artifact_images"`);
  }
}
