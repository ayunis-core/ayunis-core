import { createDatabaseClient } from "./database.client";

/** Where the images a deck holds are stored, by name. */
export async function deckImageStorageKeys(
  artifactId: string,
): Promise<Record<string, string>> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    const result = await client.query<{ name: string; storageKey: string }>(
      'SELECT name, "storageKey" FROM artifact_images WHERE "artifactId" = $1',
      [artifactId],
    );
    return Object.fromEntries(
      result.rows.map((row) => [row.name, row.storageKey]),
    );
  } finally {
    await client.end();
  }
}

/** The object key of an image the user uploaded with a message. */
export async function messageImageStorageKey(
  threadId: string,
  messageId: string,
  extension: string,
): Promise<string> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    const result = await client.query<{ orgId: string }>(
      'SELECT u."orgId" FROM threads t JOIN users u ON u.id = t."userId" WHERE t.id = $1',
      [threadId],
    );
    const orgId = result.rows[0]?.orgId;
    if (!orgId) throw new Error(`Thread ${threadId} not found`);
    return `${orgId}/${threadId}/${messageId}/0${extension}`;
  } finally {
    await client.end();
  }
}
