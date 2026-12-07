import type { UUID } from 'crypto';
import { QueryFailedError } from 'typeorm';
import type { EntityManager, Repository } from 'typeorm';
import type { Source } from 'src/domain/sources/domain/source.entity';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';
import { SourceBusyError } from 'src/domain/sources/application/sources.errors';
import type { SourceRecord } from './schema/source.record';

export const SOURCE_DELETION_LOCK_TIMEOUT_MS = 5_000;
const PG_LOCK_NOT_AVAILABLE = '55P03';

/**
 * Indexing a document holds its source, through the foreign keys of the new
 * index rows, for as long as the inserts take; a deletion waits for it only
 * briefly instead of until the statement timeout. The bound covers this lock
 * alone: once the source is held, the rest of the transaction keeps the
 * waits it had, so it cannot fail halfway with an unmapped lock timeout.
 */
export async function lockSourceForDeletion(
  manager: EntityManager,
  sourceId: UUID,
): Promise<boolean> {
  const settings: { previous: string }[] = await manager.query(
    `SELECT current_setting('lock_timeout') AS previous`,
  );
  await manager.query(
    `SET LOCAL lock_timeout = '${SOURCE_DELETION_LOCK_TIMEOUT_MS}ms'`,
  );
  let rows: unknown[];
  try {
    rows = await manager.query(
      'SELECT 1 FROM sources WHERE id = $1 FOR UPDATE',
      [sourceId],
    );
  } catch (error) {
    if (isLockNotAvailable(error)) throw new SourceBusyError(sourceId);
    throw error;
  }
  await manager.query(`SELECT set_config('lock_timeout', $1, true)`, [
    settings[0].previous,
  ]);
  return rows.length > 0;
}

function isLockNotAvailable(error: unknown): boolean {
  if (!(error instanceof QueryFailedError)) return false;
  const driverError: unknown = error.driverError;
  return (
    (driverError as { code?: string } | undefined)?.code ===
    PG_LOCK_NOT_AVAILABLE
  );
}

/**
 * One statement on purpose: Postgres re-evaluates its status predicate on a
 * row that a concurrent transaction changed, whereas selecting the failed ids
 * first and deleting them by id would remove a source that was re-queued in
 * between.
 */
export async function deleteFailedSources(
  repository: Repository<SourceRecord>,
  knowledgeBaseId: UUID,
): Promise<Pick<Source, 'id' | 'storageKey'>[]> {
  const result = await repository
    .createQueryBuilder()
    .delete()
    .where('"knowledgeBaseId" = :knowledgeBaseId', { knowledgeBaseId })
    .andWhere('status = :status', { status: SourceStatus.FAILED })
    .returning(['id', 'storageKey'])
    .execute();
  return result.raw as Pick<Source, 'id' | 'storageKey'>[];
}
