import type { QueryRunner } from 'typeorm';

/**
 * Lifts the app's statement_timeout, which aborts a scan or rewrite of a large
 * table while the API migrates at startup, and returns a function that
 * restores it. Restore it at the end of `up`: the migrations share one
 * transaction, so a lifted timeout would also apply to the ones after it.
 */
export async function liftStatementTimeout(
  queryRunner: QueryRunner,
): Promise<() => Promise<void>> {
  const [{ timeout }] = (await queryRunner.query(
    `SELECT current_setting('statement_timeout') AS timeout`,
  )) as { timeout: string }[];
  await queryRunner.query(`SET LOCAL statement_timeout = 0`);
  return async () => {
    await queryRunner.query(
      `SELECT set_config('statement_timeout', $1, true)`,
      [timeout],
    );
  };
}
