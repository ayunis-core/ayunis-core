import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Message, Thread } from '@/pages/chat/model/openapi';
import { createRunFunnelTracker } from './run-funnel-tracking';

const client = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock('@/shared/lib/openpanel', () => ({ openPanel: client }));

let nextRunId = 0;

function userMessage(): Message {
  nextRunId += 1;
  return {
    id: `user-${nextRunId}`,
    threadId: 'thread',
    createdAt: '2026-11-11T08:00:00Z',
    role: 'user',
    content: [{ type: 'text', text: 'Frage' }],
  };
}

function toolCall(id: string, name: string): Message {
  return {
    id: `assistant-${id}`,
    threadId: 'thread',
    createdAt: '2026-11-11T08:00:01Z',
    role: 'assistant',
    content: [{ type: 'tool_use', id, name, params: {} }],
  };
}

function toolResult(id: string, name: string, result: string): Message {
  return {
    id: `tool-${id}`,
    threadId: 'thread',
    createdAt: '2026-11-11T08:00:02Z',
    role: 'tool',
    content: [{ type: 'tool_result', toolId: id, toolName: name, result }],
  };
}

function threadWith(messages: Message[]): Thread {
  return {
    workspaceId: null,
    isAnonymous: false,
    mode: 'auto',
    origin: { kind: 'chat' },
    knowledgeBases: [],
    sources: [],
    mcpIntegrations: [],
    messages,
  } as unknown as Thread;
}

function streamRun(messages: Message[], thread = threadWith([])) {
  const tracker = createRunFunnelTracker({
    isAttach: false,
    voiceInput: false,
    getThread: () => thread,
  });
  messages.forEach((message) => tracker.observeMessage(message));
  tracker.observeRunEnd();
  tracker.trackDelivered();
}

function trackedEvent(name: string): Record<string, unknown> | undefined {
  const call = client.track.mock.calls.find(([event]) => event === name) as
    [string, Record<string, unknown>] | undefined;
  return call?.[1];
}

describe(createRunFunnelTracker.name, () => {
  afterEach(() => {
    client.track.mockReset();
  });

  it("reports MCP tools as integrations and the chat page's chart cards as artifacts", () => {
    streamRun([
      userMessage(),
      toolCall('mcp', 'mcp__tool__list_files__1a2b3c4d'),
      toolResult('mcp', 'mcp__tool__list_files__1a2b3c4d', '[]'),
      toolCall('chart', 'bar_chart'),
      toolResult('chart', 'bar_chart', 'Displayed'),
    ]);

    expect(trackedEvent('ai_output_delivered')).toMatchObject({
      used_integration: true,
      created_artifact: true,
    });
  });
});
