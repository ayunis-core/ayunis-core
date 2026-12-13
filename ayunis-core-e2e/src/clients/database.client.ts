import { Client } from "pg";
import { randomUUID } from "node:crypto";
import { config } from "../config";

function databasePort(): number {
  if (process.env.E2E_POSTGRES_PORT) {
    return Number(process.env.E2E_POSTGRES_PORT);
  }
  const apiPort = Number(new URL(config.apiURL).port || "3000");
  return 5432 + (apiPort - 3000);
}

export function createDatabaseClient(): Client {
  return new Client({
    host: process.env.E2E_POSTGRES_HOST ?? "localhost",
    port: databasePort(),
    user: process.env.E2E_POSTGRES_USER ?? "postgres",
    password: process.env.E2E_POSTGRES_PASSWORD ?? "postgres",
    database: process.env.E2E_POSTGRES_DB ?? "ayunis",
  });
}

export async function setSubscriptionAccessEnd(
  subscriptionId: string,
  endsAt: Date | null,
): Promise<void> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    const result = await client.query(
      'UPDATE subscriptions SET "endsAt" = $1 WHERE id = $2',
      [endsAt, subscriptionId],
    );
    if (result.rowCount !== 1) {
      throw new Error(`Subscription ${subscriptionId} was not updated`);
    }
  } finally {
    await client.end();
  }
}

export async function countSubscriptionAccessAdjustments(
  subscriptionId: string,
  reason: string,
): Promise<number> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    const result = await client.query<{ count: string }>(
      `SELECT COUNT(*) AS count
       FROM subscription_access_adjustments
       WHERE "subscriptionId" = $1 AND reason = $2`,
      [subscriptionId, reason],
    );
    return Number(result.rows[0]?.count ?? 0);
  } finally {
    await client.end();
  }
}

export async function seedCertificateOverviewMembers(
  orgId: string,
  prefix: string,
) {
  const client = createDatabaseClient();
  await client.connect();
  try {
    const members = Array.from({ length: 26 }, (_, index) => ({
      id: randomUUID(),
      name: `${prefix} ${String(index).padStart(2, "0")}`,
      email: `${prefix}-${index}@e2e.local`,
    }));
    const excluded = {
      id: randomUUID(),
      name: `${prefix} Completed`,
      email: `${prefix}-completed@e2e.local`,
    };
    const unrelated = {
      id: randomUUID(),
      name: "Unrelated Member",
      email: `unrelated-${randomUUID()}@example.com`,
    };
    await client.query(
      `INSERT INTO users (id, name, email, role, "orgId", "passwordHash")
       SELECT id::uuid, name, email, 'user', $1::uuid, NULL
       FROM jsonb_to_recordset($2::jsonb) AS members(id text, name text, email text)`,
      [orgId, JSON.stringify([...members, excluded, unrelated])],
    );
    await client.query(
      `INSERT INTO academy_completion (id, "userId", "completedAt") VALUES ($1, $2, $3)`,
      [randomUUID(), excluded.id, new Date("2026-01-15T12:00:00Z")],
    );
    return { members, excluded, unrelated };
  } finally {
    await client.end();
  }
}

export type ReleaseNoteMedia =
  | { type: "image"; storageKey: string; contentType: string }
  | { type: "loom"; url: string };

/**
 * The release note the sync stored for an Announcable note, and whether it
 * was announced; null while it is not stored.
 */
export async function findSyncedReleaseNote(
  announcableId: string,
): Promise<{ headline: string; announced: boolean } | null> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    const result = await client.query<{
      headline: string;
      announced: boolean;
    }>(
      `SELECT headline, announced FROM release_notes WHERE "announcableId" = $1`,
      [announcableId],
    );
    return result.rows[0] ?? null;
  } finally {
    await client.end();
  }
}

/** The first image of a thread's first user message. */
export async function findUserMessageImage(
  threadId: string,
): Promise<{ messageId: string; contentType: string }> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    const result = await client.query<{ id: string; contentType: string }>(
      `SELECT m.id, image->>'contentType' AS "contentType"
       FROM messages m, jsonb_array_elements(m.content) AS image
       WHERE m."threadId" = $1 AND m.role = 'user'
         AND image->>'type' = 'image' AND (image->>'index')::int = 0
       ORDER BY m."createdAt"
       LIMIT 1`,
      [threadId],
    );
    const [row] = result.rows;
    if (!row) throw new Error(`Thread ${threadId} has no user message image`);
    return { messageId: row.id, contentType: row.contentType };
  } finally {
    await client.end();
  }
}

/** Invites only expire with time, so specs backdate them directly. */
export async function expireInvites(emails: string[]): Promise<void> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    const result = await client.query(
      `UPDATE invites SET "expiresAt" = now() - interval '1 day'
       WHERE email = ANY($1::text[])`,
      [emails],
    );
    if (result.rowCount !== emails.length) {
      throw new Error(`Expected to expire ${emails.length} invites`);
    }
  } finally {
    await client.end();
  }
}

export type WorkspaceRole = "admin" | "manager" | "user";

/**
 * No API adds workspace members yet, so specs insert membership rows
 * directly. `joinedAt` orders members by how long they have belonged.
 */
export async function addWorkspaceMember(params: {
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
  joinedAt: Date;
}): Promise<void> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    await client.query(
      `INSERT INTO workspace_members
         (id, "createdAt", "updatedAt", "workspaceId", "userId", role)
       VALUES ($1, $2, $2, $3, $4, $5)`,
      [
        randomUUID(),
        params.joinedAt,
        params.workspaceId,
        params.userId,
        params.role,
      ],
    );
  } finally {
    await client.end();
  }
}

export async function findWorkspaceMemberRoles(
  workspaceId: string,
): Promise<Record<string, WorkspaceRole>> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    const result = await client.query<{ userId: string; role: WorkspaceRole }>(
      `SELECT "userId", role FROM workspace_members WHERE "workspaceId" = $1`,
      [workspaceId],
    );
    return Object.fromEntries(
      result.rows.map((row) => [row.userId, row.role]),
    );
  } finally {
    await client.end();
  }
}

export async function countWorkspaceRows(workspaceId: string): Promise<{
  workspaces: number;
  skills: number;
  knowledgeBases: number;
}> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    const result = await client.query<{
      workspaces: number;
      skills: number;
      knowledgeBases: number;
    }>(
      `SELECT
         (SELECT COUNT(*)::int FROM workspaces WHERE id = $1) AS workspaces,
         (SELECT COUNT(*)::int FROM skills WHERE "workspaceId" = $1) AS skills,
         (SELECT COUNT(*)::int FROM knowledge_bases WHERE "workspaceId" = $1)
           AS "knowledgeBases"`,
      [workspaceId],
    );
    const [row] = result.rows;
    if (!row) throw new Error(`Could not count rows of ${workspaceId}`);
    return row;
  } finally {
    await client.end();
  }
}

export interface RecordingAudioRows {
  storageKey: string | null;
  /** The transcript segments, in order, with the speaker label apart from the text. */
  segments: { speaker: string | null; text: string; start: number; end: number }[];
  /** Search index entries of the audio's transcript. */
  indexEntries: number;
  /** Time ranges of the transcript chunks the index entries point at. */
  chunkRanges: { start: number; end: number }[];
  /** Search index entries of the recording's summary, kept under the same source. */
  summaryIndexEntries: number;
  /** What the summary's index entries contain. */
  summaryIndexContents: string[];
}

/** What the database keeps of a recording's audio; null once it is gone. */
export async function findRecordingAudioRows(
  recordingId: string,
): Promise<RecordingAudioRows | null> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    const source = await client.query<{ id: string; storageKey: string | null }>(
      'SELECT id, "storageKey" FROM sources WHERE "recordingId" = $1',
      [recordingId],
    );
    const audio = source.rows[0];
    if (!audio) return null;
    const segments = await client.query<{
      speaker: string | null;
      text: string;
      start: number;
      end: number;
    }>(
      `SELECT speaker, text, "startSeconds" AS start, "endSeconds" AS "end"
       FROM source_transcript_segments WHERE "sourceId" = $1 ORDER BY position`,
      [audio.id],
    );
    const chunks = await client.query<{
      start: number;
      end: number;
      summary: boolean;
      content: string;
    }>(
      `SELECT (c.meta->>'start')::float AS start, (c.meta->>'end')::float AS "end",
         c.meta->>'kind' IS NOT DISTINCT FROM 'summary' AS summary, p.content
       FROM parent_chunks p JOIN source_content_chunks c ON c.id = p."relatedChunkId"
       WHERE p."relatedDocumentId" = $1`,
      [audio.id],
    );
    const transcriptChunks = chunks.rows.filter(({ summary }) => !summary);
    return {
      storageKey: audio.storageKey,
      segments: segments.rows,
      indexEntries: transcriptChunks.length,
      chunkRanges: transcriptChunks.map(({ start, end }) => ({ start, end })),
      summaryIndexEntries: chunks.rows.length - transcriptChunks.length,
      summaryIndexContents: chunks.rows
        .filter(({ summary }) => summary)
        .map(({ content }) => content),
    };
  } finally {
    await client.end();
  }
}

/** Rows left behind by a deleted audio source: segments and index entries. */
export async function countOrphanedAudioRows(sourceIds: string[]): Promise<number> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    const result = await client.query<{ count: string }>(
      `SELECT (SELECT COUNT(*) FROM sources WHERE id = ANY($1))
        + (SELECT COUNT(*) FROM source_transcript_segments WHERE "sourceId" = ANY($1))
        + (SELECT COUNT(*) FROM parent_chunks WHERE "relatedDocumentId" = ANY($1)) AS count`,
      [sourceIds],
    );
    return Number(result.rows[0]?.count ?? 0);
  } finally {
    await client.end();
  }
}

export async function findRecordingAudioSourceId(
  recordingId: string,
): Promise<string | null> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    const result = await client.query<{ id: string }>(
      'SELECT id FROM sources WHERE "recordingId" = $1',
      [recordingId],
    );
    return result.rows[0]?.id ?? null;
  } finally {
    await client.end();
  }
}

/** Where the summary run of a recording is (`pending`, `running`, …); null without one. */
export async function findRecordingSummaryRunStatus(
  recordingId: string,
): Promise<string | null> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    const result = await client.query<{ status: string }>(
      'SELECT status FROM recording_summaries WHERE "recordingId" = $1',
      [recordingId],
    );
    return result.rows[0]?.status ?? null;
  } finally {
    await client.end();
  }
}

/** Summary rows, summary chunks and index entries left of a recording and its audio. */
export async function countRecordingSummaryRows(
  recordingId: string,
  audioSourceId: string,
): Promise<number> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    const result = await client.query<{ count: string }>(
      `SELECT (SELECT COUNT(*) FROM recording_summaries WHERE "recordingId" = $1)
        + (SELECT COUNT(*) FROM source_content_chunks
           WHERE "sourceId" = $2 AND meta->>'kind' = 'summary')
        + (SELECT COUNT(*) FROM parent_chunks WHERE "relatedDocumentId" = $2) AS count`,
      [recordingId, audioSourceId],
    );
    return Number(result.rows[0]?.count ?? 0);
  } finally {
    await client.end();
  }
}

/** Speaker names stored for a recording, also after it was deleted. */
export async function countRecordingSpeakerNames(
  recordingId: string,
): Promise<number> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    const result = await client.query<{ count: string }>(
      'SELECT COUNT(*) AS count FROM recording_speaker_names WHERE "recordingId" = $1',
      [recordingId],
    );
    return Number(result.rows[0]?.count ?? 0);
  } finally {
    await client.end();
  }
}

/**
 * The `provider::model` of the recording summary usage (language model token
 * entries, not the embedding of the transcript) attributed to the user,
 * oldest first.
 */
export async function findRecordingUsageModels(
  userId: string,
): Promise<string[]> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    const result = await client.query<{ model: string }>(
      `SELECT provider || '::' || model_name AS model FROM usage WHERE "userId" = $1 AND "attribution_type" = 'user' AND "category" = 'recordings' AND "consumption_kind" = 'tokens' AND NOT EXISTS (SELECT 1 FROM models WHERE models.type = 'embedding' AND models.provider::text = usage.provider::text AND models.name = usage.model_name) ORDER BY "createdAt"`,
      [userId],
    );
    return result.rows.map(({ model }) => model);
  } finally {
    await client.end();
  }
}

/** How many recording uploads the user has started in the current window. */
export async function findRecordingUploadCount(
  userId: string,
): Promise<number | null> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    const result = await client.query<{ count: number }>(
      `SELECT count FROM usage_quotas
       WHERE "userId" = $1 AND "quotaType" = 'FAIR_USE_RECORDINGS'`,
      [userId],
    );
    return result.rows[0]?.count ?? null;
  } finally {
    await client.end();
  }
}

/** Moves the user's recording upload window into the past, as if it had passed. */
export async function expireRecordingUploadWindow(
  userId: string,
): Promise<void> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    const result = await client.query(
      `UPDATE usage_quotas
       SET "windowStartAt" = "windowStartAt"
         - make_interval(secs => "windowDurationMs" / 1000.0 + 1)
       WHERE "userId" = $1 AND "quotaType" = 'FAIR_USE_RECORDINGS'`,
      [userId],
    );
    if (result.rowCount !== 1) {
      throw new Error(`No recording upload window of user ${userId}`);
    }
  } finally {
    await client.end();
  }
}

/** Puts a ready source back into processing, as if its job were still running. */
export async function markSourceProcessing(sourceId: string): Promise<void> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    const result = await client.query(
      `UPDATE sources SET status = 'processing', "processingStartedAt" = now()
       WHERE id = $1`,
      [sourceId],
    );
    if (result.rowCount !== 1) {
      throw new Error(`Source ${sourceId} was not updated`);
    }
  } finally {
    await client.end();
  }
}

/**
 * Saves an org setting for a settable feature flag straight to the database,
 * also for a flag that server config sets, which the API refuses. Only takes
 * effect on a backend whose server config leaves the flag unset.
 */
export async function setOrgFeatureFlag(
  orgId: string,
  flag: string,
  enabled: boolean,
): Promise<void> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    await client.query(
      `INSERT INTO org_feature_flags ("orgId", flag, enabled)
       VALUES ($1, $2, $3)
       ON CONFLICT ("orgId", flag) DO UPDATE SET enabled = EXCLUDED.enabled`,
      [orgId, flag, enabled],
    );
  } finally {
    await client.end();
  }
}
