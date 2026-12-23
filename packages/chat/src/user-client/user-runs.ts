import {
  activeRunsControllerCancel,
  activeRunsControllerFindActive,
} from '@ayunis/api-client/endpoints';
import { apiFetch } from '@ayunis/api-client/transport';
import type { ChatRunsClient } from '#/engine/client/chat-client.ts';
import type { RunMessagePayload } from '#/engine/runs/run-endpoints.ts';

const streamHeaders = {
  Accept: 'text/event-stream',
  'Cache-Control': 'no-cache',
};

function messageForm(payload: RunMessagePayload): FormData {
  const form = new FormData();
  form.append('threadId', payload.threadId);
  if (payload.text !== undefined) form.append('text', payload.text);
  for (const image of payload.images ?? []) form.append('images', image);
  if (payload.imageAltTexts?.length)
    form.append('imageAltTexts', JSON.stringify(payload.imageAltTexts));
  if (payload.toolResult)
    form.append('toolResult', JSON.stringify(payload.toolResult));
  if (payload.decisions)
    form.append('decisions', JSON.stringify(payload.decisions));
  appendRunOptions(form, payload);
  return form;
}

function appendRunOptions(form: FormData, payload: RunMessagePayload): void {
  if (payload.skillId) form.append('skillId', payload.skillId);
  if (payload.regenerate) form.append('regenerate', 'true');
  if (payload.streaming !== undefined)
    form.append('streaming', String(payload.streaming));
}

export function createUserRuns(): Required<ChatRunsClient> {
  return {
    send: (payload, signal) =>
      apiFetch('/runs/send-message', {
        method: 'POST',
        headers: streamHeaders,
        body: messageForm(payload),
        signal,
      }),
    follow: (threadId, signal) =>
      apiFetch(`/runs/threads/${threadId}/events`, {
        method: 'GET',
        headers: streamHeaders,
        signal,
      }),
    cancel: (threadId) => activeRunsControllerCancel(threadId),
    active: (signal) => activeRunsControllerFindActive(signal),
  };
}
