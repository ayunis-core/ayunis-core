import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddConfirmationsToEnvironments1798601240445 implements MigrationInterface {
  name = 'AddConfirmationsToEnvironments1798601240445';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "environments" ADD "confirm_file_changes" boolean NOT NULL DEFAULT false`,
    );
    await queryRunner.query(
      `ALTER TABLE "environments" ADD "confirm_commands" boolean NOT NULL DEFAULT false`,
    );
    await queryRunner.query(
      `ALTER TABLE "environments" ADD "confirmed_tools" text array NOT NULL DEFAULT '{}'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "environments" DROP COLUMN "confirmed_tools"`,
    );
    await queryRunner.query(
      `ALTER TABLE "environments" DROP COLUMN "confirm_commands"`,
    );
    await queryRunner.query(
      `ALTER TABLE "environments" DROP COLUMN "confirm_file_changes"`,
    );
  }
}
