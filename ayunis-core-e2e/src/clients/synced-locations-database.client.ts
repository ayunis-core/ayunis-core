import { createDatabaseClient } from "./database.client";

/** Makes the location's scheduled sync due, as it is once its interval has passed. */
export async function makeSyncedLocationDue(locationId: string): Promise<void> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    const result = await client.query(
      `UPDATE knowledge_base_synced_locations SET "nextSyncAt" = now() - interval '1 minute' WHERE id = $1`,
      [locationId],
    );
    if (result.rowCount !== 1)
      throw new Error(`Synced location ${locationId} was not updated`);
  } finally {
    await client.end();
  }
}
