import { randomUUID } from 'node:crypto';
import { createDatabaseClient } from './database.client';

/**
 * Stores a turn whose answer called a tool, for specs about chats from before
 * new chats stopped offering that tool.
 */
export async function addToolCallTurn(
  threadId: string,
  name: string,
  params: object,
): Promise<void> {
  const toolId = randomUUID();
  const turn = [
    ['user', { type: 'text', text: `Stored call of ${name}` }],
    ['assistant', { type: 'tool_use', id: toolId, name, params }],
    [
      'tool',
      {
        type: 'tool_result',
        toolId,
        toolName: name,
        result: 'Tool has been displayed successfully',
      },
    ],
    ['assistant', { type: 'text', text: `${name} displayed` }],
  ] as const;
  const client = createDatabaseClient();
  await client.connect();
  try {
    for (const [index, [role, content]] of turn.entries()) {
      await client.query(
        `INSERT INTO messages (id, "createdAt", "threadId", role, content)
         VALUES ($1, now() - make_interval(secs => $2), $3, $4, $5)`,
        [
          randomUUID(),
          turn.length - index,
          threadId,
          role,
          JSON.stringify([content]),
        ],
      );
    }
  } finally {
    await client.end();
  }
}
