import { createDatabaseClient } from "./database.client";

/**
 * The remote environment attached to a chat. No API returns it yet; the
 * environment's tools in the chat are what users will see of it.
 */
export async function findThreadEnvironmentId(
  threadId: string,
): Promise<string | null> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    const result = await client.query<{ environment_id: string | null }>(
      "SELECT environment_id FROM threads WHERE id = $1",
      [threadId],
    );
    if (result.rowCount !== 1) throw new Error(`Thread ${threadId} not found`);
    return result.rows[0].environment_id;
  } finally {
    await client.end();
  }
}

/**
 * Attaches the environment to the chat as an allowed `request_environment`
 * call does, for specs about a chat that already uses one.
 */
export async function attachEnvironmentToThread(
  threadId: string,
  environmentId: string,
): Promise<void> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    const result = await client.query(
      "UPDATE threads SET environment_id = $2 WHERE id = $1",
      [threadId, environmentId],
    );
    if (result.rowCount !== 1) throw new Error(`Thread ${threadId} not found`);
  } finally {
    await client.end();
  }
}
