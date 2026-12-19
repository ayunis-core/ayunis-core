import { randomUUID } from 'node:crypto';
import { createDatabaseClient } from './database.client';

/**
 * Masks only come from the anonymisation service, which the CI stack
 * doesn't run, so specs store a thread's mask directly. Its token is
 * `{{pii:<CATEGORY>_<maskIndex>}}`.
 */
export async function addThreadPiiMask(
  threadId: string,
  category: string,
  maskIndex: number,
  value: string,
): Promise<void> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    await client.query(
      `INSERT INTO thread_pii_masks (id, "threadId", category, "maskIndex", value)
       VALUES ($1, $2, $3, $4, $5)`,
      [randomUUID(), threadId, category, maskIndex, value],
    );
  } finally {
    await client.end();
  }
}
