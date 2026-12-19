import type { MigrationInterface, QueryRunner } from 'typeorm';
import { liftStatementTimeout } from 'src/db/migration-utils/statement-timeout';

/**
 * Deletes the usage of the retired Synaforce provider, so the next migration
 * can drop it from the provider enum.
 */
export class DeleteSynaforceUsage1797609307710 implements MigrationInterface {
  name = 'DeleteSynaforceUsage1797609307710';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const restoreStatementTimeout = await liftStatementTimeout(queryRunner);
    await queryRunner.query(
      `DELETE FROM "usage" WHERE "provider" = 'synaforce'`,
    );
    await restoreStatementTimeout();
  }

  // The deleted usage cannot be restored.
  public async down(): Promise<void> {}
}
