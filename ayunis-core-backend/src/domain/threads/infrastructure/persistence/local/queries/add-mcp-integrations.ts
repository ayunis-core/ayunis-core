import type { EntityManager } from 'typeorm';
import type { AddMcpIntegrationsParams } from 'src/domain/threads/application/ports/threads.repository.port';
import { ThreadNotFoundError } from 'src/domain/threads/application/threads.errors';
import { personalOrMemberWorkspaceSql } from './personal-or-member-workspace';

// The thread is selected in the same statement as the insert, so the result
// tells an unreachable thread apart from integrations that were all attached.
const ADD_MCP_INTEGRATIONS_SQL = `
  WITH thread AS (
    SELECT t.id FROM threads t
    WHERE t.id = $1 AND t."userId" = $2
      AND ${personalOrMemberWorkspaceSql('t."workspaceId"', '$2')}
  ), attached AS (
    INSERT INTO thread_mcp_integrations ("threadsId", "mcpIntegrationsId")
    SELECT thread.id, requested.id
    FROM thread CROSS JOIN unnest(CAST($3 AS varchar[])) AS requested(id)
    ON CONFLICT ("threadsId", "mcpIntegrationsId") DO NOTHING
  )
  SELECT id FROM thread
`;

/**
 * One insert that skips integrations the thread already holds, so concurrent
 * adds never drop each other's entries.
 */
export async function addMcpIntegrations(
  manager: EntityManager,
  params: AddMcpIntegrationsParams,
): Promise<void> {
  const rows = await manager.query<{ id: string }[]>(ADD_MCP_INTEGRATIONS_SQL, [
    params.threadId,
    params.userId,
    params.mcpIntegrationIds,
  ]);
  if (rows.length === 0) {
    throw new ThreadNotFoundError(params.threadId, params.userId);
  }
}
