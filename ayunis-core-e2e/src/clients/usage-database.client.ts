import { createDatabaseClient } from "./database.client";

export interface UsageEntry {
  kind: string;
  category: string;
  attribution: string;
  userId: string | null;
  apiKeyId: string | null;
  provider: string;
  audioSeconds: number | null;
  pages: number | null;
  inputTokens: number | null;
}

/** The organization's usage entries, oldest first. */
export async function findOrganizationUsage(
  organizationId: string,
): Promise<UsageEntry[]> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    const result = await client.query<UsageEntry>(
      `SELECT consumption_kind AS kind, category, attribution_type AS attribution, "userId", "apiKeyId", provider, audio_seconds::float AS "audioSeconds", pages, "inputTokens" FROM usage WHERE "organizationId" = $1 ORDER BY "createdAt"`,
      [organizationId],
    );
    return result.rows;
  } finally {
    await client.end();
  }
}
