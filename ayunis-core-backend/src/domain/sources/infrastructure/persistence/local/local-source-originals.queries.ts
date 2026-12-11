import type { EntityManager } from 'typeorm';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';

/**
 * Judged per storage key because the sheets of a workbook share one file.
 * Skipping locked rows keeps a batch from deadlocking with a transaction that
 * locks several sources; a skipped sheet still references the file, so the
 * caller has to check for references before it removes the object.
 */
export async function forgetProcessedOriginals(
  manager: EntityManager,
  chatUploadsBefore: Date,
  limit: number,
): Promise<string[]> {
  const [forgotten]: [{ storageKey: string }[], number] = await manager.query(
    `WITH original AS (
       SELECT id, "storageKey" FROM sources
       WHERE "storageKey" IN (
         SELECT s."storageKey" FROM sources s
         WHERE s."storageKey" IS NOT NULL
         GROUP BY s."storageKey"
         HAVING bool_and(
           s.status = $1
           AND s."replacesSourceId" IS NULL
           AND (s."createdAt" < $2 OR NOT EXISTS (
             SELECT 1 FROM thread_source_assignments a
             WHERE a."sourceId" = s.id AND a."originSkillId" IS NULL
           ))
         )
         LIMIT $3
       )
       FOR UPDATE SKIP LOCKED
     )
     UPDATE sources SET "storageKey" = NULL
     FROM original WHERE sources.id = original.id
     RETURNING original."storageKey"`,
    [SourceStatus.READY, chatUploadsBefore, limit],
  );
  return [...new Set(forgotten.map(({ storageKey }) => storageKey))];
}
