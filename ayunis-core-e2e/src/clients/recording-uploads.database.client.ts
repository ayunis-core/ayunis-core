import { createDatabaseClient } from './database.client';

/** Upload sessions reserved for a recording's audio, whatever their state. */
export async function countRecordingUploadSessions(
  recordingId: string,
): Promise<number> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    const result = await client.query<{ count: string }>(
      `SELECT COUNT(*) AS count FROM source_upload_sessions
       WHERE "targetType" = 'recording' AND "targetId" = $1`,
      [recordingId],
    );
    return Number(result.rows[0]?.count ?? 0);
  } finally {
    await client.end();
  }
}
