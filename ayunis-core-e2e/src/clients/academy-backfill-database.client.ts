import { readFileSync } from "node:fs";
import path from "node:path";
import { createDatabaseClient } from "./database.client";

const NIDDA_ORG_ID_LITERAL = "'64dc46da-a9b8-4510-b666-1c0c9b6d9517'";

export async function setLegacyAcademyAccountCreatedAt(
  orgId: string,
  userId: string,
): Promise<void> {
  const client = createDatabaseClient();
  await client.connect();
  try {
    const result = await client.query(
      `UPDATE users SET "createdAt" = TIMESTAMP '2026-10-01 00:00:00'
       WHERE id = $1 AND "orgId" = $2`,
      [userId, orgId],
    );
    if (result.rowCount !== 1) throw new Error("Legacy user was not updated");
  } finally {
    await client.end();
  }
}

export async function backfillAcademyForTestOrg(
  orgId: string,
): Promise<number> {
  const sql = readFileSync(
    path.resolve(
      process.cwd(),
      "../ayunis-core-backend/src/db/scripts/backfill-nidda-academy.sql",
    ),
    "utf8",
  );
  if (!sql.includes(NIDDA_ORG_ID_LITERAL)) {
    throw new Error("The backfill script no longer targets Stadt Nidda");
  }
  // Worker orgs are generated per run; exercise the repair without targeting
  // the real customer. The PostgreSQL integration spec verifies the literal ID.
  const testSql = sql.replace(NIDDA_ORG_ID_LITERAL, "$1");
  const client = createDatabaseClient();
  await client.connect();
  try {
    const result = await client.query(testSql, [orgId]);
    return result.rowCount ?? 0;
  } finally {
    await client.end();
  }
}
