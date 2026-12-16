import type { APIRequestContext, APIResponse } from '@playwright/test';
import type { ActiveThreadRunResponseDto } from '../generated/ayunisCoreAPI.schemas';
import { generatedApi } from './generated-api';
import { config } from '../../config';

export const SLOW_TOOL_PREPARATION_PROMPT = 'E2E trigger slow tool preparation';

/**
 * Sends a message that keeps its run busy and stops listening right away;
 * the run carries on without the request.
 */
export async function sendMessageAndLeave(
  api: APIRequestContext,
  threadId: string,
): Promise<void> {
  await api
    .post(`${config.apiURL}/api/runs/send-message`, {
      multipart: {
        threadId,
        text: SLOW_TOOL_PREPARATION_PROMPT,
        streaming: 'true',
      },
      timeout: 1_500,
    })
    .catch(() => undefined);
}

export function listActiveRuns(
  api: APIRequestContext,
): Promise<ActiveThreadRunResponseDto[]> {
  return generatedApi.activeRunsControllerFindActive({ api });
}

export function requestRunAttach(
  api: APIRequestContext,
  threadId: string,
): Promise<APIResponse> {
  return api.get(`${config.apiURL}/api/runs/threads/${threadId}/events`, {
    timeout: 5_000,
  });
}

export function requestRunCancel(
  api: APIRequestContext,
  threadId: string,
): Promise<APIResponse> {
  return api.post(`${config.apiURL}/api/runs/threads/${threadId}/cancel`);
}

/** Asks to regenerate the thread's last answer and reads the whole run stream. */
export async function requestAnswerRegeneration(
  api: APIRequestContext,
  threadId: string,
): Promise<string> {
  const response = await api.post(`${config.apiURL}/api/runs/send-message`, {
    multipart: { threadId, regenerate: 'true', streaming: 'true' },
  });
  return response.text();
}

/**
 * Has the mock model call one tool with the given arguments (the backend's
 * "E2E call tool" trigger) and waits for the run to finish.
 */
export async function callToolInThread(
  api: APIRequestContext,
  threadId: string,
  name: string,
  args: Record<string, unknown>,
): Promise<string> {
  const response = await api.post(`${config.apiURL}/api/runs/send-message`, {
    multipart: {
      threadId,
      text: `E2E call tool: ${JSON.stringify({ name, arguments: args })}`,
      streaming: 'true',
    },
  });
  return response.text();
}
