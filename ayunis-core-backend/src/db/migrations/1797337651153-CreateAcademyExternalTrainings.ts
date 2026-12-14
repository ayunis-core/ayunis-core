import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAcademyExternalTrainings1797337651153 implements MigrationInterface {
  name = 'CreateAcademyExternalTrainings1797337651153';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "academy_external_trainings" ("id" character varying NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "userId" character varying NOT NULL, "completedAt" TIMESTAMP NOT NULL, "recordedByUserId" character varying, CONSTRAINT "UQ_academy_external_trainings_userId" UNIQUE ("userId"), CONSTRAINT "PK_d7cb27a1f71848e172831051c99" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "academy_external_trainings" ADD CONSTRAINT "FK_adf44ee6836a5c65847e105bdf8" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "academy_external_trainings" ADD CONSTRAINT "FK_a5a2d3099733341f0da09c06ef4" FOREIGN KEY ("recordedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "academy_external_trainings" DROP CONSTRAINT "FK_a5a2d3099733341f0da09c06ef4"`,
    );
    await queryRunner.query(
      `ALTER TABLE "academy_external_trainings" DROP CONSTRAINT "FK_adf44ee6836a5c65847e105bdf8"`,
    );
    await queryRunner.query(`DROP TABLE "academy_external_trainings"`);
  }
}
