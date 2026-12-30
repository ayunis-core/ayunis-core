import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRequiredEnvironmentToSkills1798604270732 implements MigrationInterface {
  name = 'AddRequiredEnvironmentToSkills1798604270732';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "skills" ADD "required_environment_id" character varying`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_11bad96221cdae3a45a7454c54" ON "skills" ("required_environment_id") WHERE "required_environment_id" IS NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "skills" ADD CONSTRAINT "FK_706a1ff51824fdd7850f8d78119" FOREIGN KEY ("required_environment_id") REFERENCES "environments"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "skills" DROP CONSTRAINT "FK_706a1ff51824fdd7850f8d78119"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_11bad96221cdae3a45a7454c54"`,
    );
    await queryRunner.query(
      `ALTER TABLE "skills" DROP COLUMN "required_environment_id"`,
    );
  }
}
