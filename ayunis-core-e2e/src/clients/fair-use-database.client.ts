import { randomUUID } from "node:crypto";
import { createDatabaseClient } from "./database.client";

/** Uses up the user's image fair-use quota for the next day. */
export async function exhaustImageFairUseQuota(email: string): Promise<void> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    const result = await client.query(
      `INSERT INTO usage_quotas
         (id, "userId", "quotaType", count, "windowStartAt", "windowDurationMs")
       SELECT $1, id, 'FAIR_USE_IMAGES', 1000000, now(), 86400000
       FROM users WHERE email = $2
       ON CONFLICT ("userId", "quotaType")
       DO UPDATE SET count = 1000000, "windowStartAt" = now(),
         "windowDurationMs" = 86400000`,
      [randomUUID(), email],
    );
    if (result.rowCount !== 1) {
      throw new Error(`No user ${email} to exhaust the image quota of`);
    }
  } finally {
    await client.end();
  }
}

export async function resetImageFairUseQuota(email: string): Promise<void> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    await client.query(
      `DELETE FROM usage_quotas
       WHERE "quotaType" = 'FAIR_USE_IMAGES'
         AND "userId" = (SELECT id FROM users WHERE email = $1)`,
      [email],
    );
  } finally {
    await client.end();
  }
}
