import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddContextTokensToThreads1796111197662 implements MigrationInterface {
  name = 'AddContextTokensToThreads1796111197662';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "threads" ADD "context_tokens" integer NOT NULL DEFAULT '0'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "threads" DROP COLUMN "context_tokens"`,
    );
  }
}
