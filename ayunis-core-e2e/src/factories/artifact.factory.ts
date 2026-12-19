import type { APIRequestContext } from '@playwright/test';
import { listThreadArtifacts } from '../clients/api/artifacts.client';
import { generatedApi } from '../clients/api/generated-api';
import { getEffectiveDefaultModel } from '../clients/api/models.client';
import { callToolInThread } from '../clients/api/runs.client';

export async function createChat(
  api: APIRequestContext,
  workspaceId?: string,
  permittedModelId?: string,
): Promise<string> {
  const modelId =
    permittedModelId ?? (await getEffectiveDefaultModel(api))?.id;
  if (!modelId) throw new Error('The user has no default model');
  const thread = await generatedApi.threadsControllerCreate(
    { modelId, isAnonymous: false, workspaceId },
    { api },
  );
  return thread.id;
}

/**
 * Calls a tool through the mock model in a chat without artifacts and returns
 * the artifact it created.
 */
export async function createArtifactWithTool(
  api: APIRequestContext,
  threadId: string,
  tool: string,
  args: Record<string, unknown>,
): Promise<string> {
  const run = await callToolInThread(api, threadId, tool, args);
  const artifacts = await listThreadArtifacts(api, threadId);
  if (artifacts.length !== 1) {
    throw new Error(`${tool} created no artifact: ${run.slice(-500)}`);
  }
  return artifacts[0].id;
}
