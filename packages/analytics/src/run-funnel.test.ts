import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GetThreadResponseDto } from '@ayunis/api-client/schemas';
import type { OpenPanel } from '@openpanel/web';
import { createRunFunnelTracker } from './run-funnel';

type Thread = GetThreadResponseDto;
type Message = Thread['messages'][number];

const client = { track: vi.fn() };
const surfaceTools = new Map<string, unknown>([
  ['bar_chart', { createsArtifact: true }],
  ['send_email', {}],
]);

function createTracker(thread: Thread) {
  return createRunFunnelTracker(client as unknown as OpenPanel, {
    isAttach: false,
    voiceInput: false,
    getThread: () => thread,
    surfaceTools,
  });
}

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
  const tracker = createTracker(thread);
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

  it('reports a knowledge base the run queried', () => {
    streamRun([
      userMessage(),
      toolCall('kb', 'knowledge_query'),
      toolResult('kb', 'knowledge_query', 'Satzung § 3'),
    ]);

    expect(trackedEvent('ai_output_delivered')).toMatchObject({
      used_knowledge_base: true,
      used_source: false,
      used_internet_search: false,
      used_skill: false,
      used_integration: false,
      created_artifact: false,
    });
  });

  it('reports every used flag false for a run without tools', () => {
    streamRun([userMessage()]);

    expect(trackedEvent('ai_output_delivered')).toMatchObject({
      used_knowledge_base: false,
      used_source: false,
      used_internet_search: false,
      used_skill: false,
      used_integration: false,
      created_artifact: false,
    });
  });

  it('reports unknown tools as integrations and surface tools that create artifacts as artifacts', () => {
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

  it('reports neither an integration nor an artifact for a surface tool that creates none', () => {
    streamRun([
      userMessage(),
      toolCall('mail', 'send_email'),
      toolResult('mail', 'send_email', 'Displayed'),
    ]);

    expect(trackedEvent('ai_output_delivered')).toMatchObject({
      used_integration: false,
      created_artifact: false,
    });
  });

  it('does not count tool calls that ended in an error', () => {
    streamRun([
      userMessage(),
      toolCall('search', 'internet_search'),
      toolResult(
        'search',
        'internet_search',
        "The tool didn't provide any result due to an unknown error",
      ),
      toolCall('skill', 'activate_skill'),
      toolResult(
        'skill',
        'activate_skill',
        'A tool with the name activate_skill was not found. It might have been removed or renamed.',
      ),
      toolCall('source', 'source_query'),
    ]);

    expect(trackedEvent('ai_output_delivered')).toMatchObject({
      used_internet_search: false,
      used_skill: false,
      used_source: false,
    });
  });

  it('counts every successful tool call of the run by the context it used, without failed ones', () => {
    const calls: [string, string, string][] = [
      ['kb-1', 'knowledge_query', 'Satzung § 3'],
      ['kb-2', 'knowledge_get_text', 'Satzung'],
      ['rec', 'recording_search', 'Sitzung'],
      ['oparl', 'oparl_search', 'Antrag'],
      ['code', 'code_execution', '42'],
      ['memory', 'set_memory', 'Saved'],
      ['history', 'chat_grep', 'Haushalt'],
      ['mcp', 'mcp__tool__list_files__1a2b3c4d', '[]'],
      ['chart', 'bar_chart', 'Displayed'],
      [
        'failed',
        'recording_list',
        "The tool didn't provide any result due to an unknown error",
      ],
    ];

    streamRun([
      userMessage(),
      ...calls.flatMap(([id, name, result]) => [
        toolCall(id, name),
        toolResult(id, name, result),
      ]),
      toolCall('pending', 'source_query'),
    ]);

    expect(trackedEvent('ai_output_delivered')).toMatchObject({
      knowledge_base_uses: 2,
      source_uses: 0,
      recording_uses: 1,
      oparl_uses: 1,
      internet_search_uses: 0,
      integration_uses: 1,
      skill_uses: 0,
      artifact_uses: 1,
      code_execution_uses: 1,
      memory_uses: 1,
      chat_history_uses: 1,
      used_integration: true,
    });
  });

  it('reports the first message of a thread as its first turn even when the thread already saved it', () => {
    const message = userMessage();

    streamRun([message], threadWith([message]));

    expect(trackedEvent('run_started')).toMatchObject({ thread_turn: 'first' });
    expect(trackedEvent('ai_output_delivered')).toMatchObject({
      thread_turn: 'first',
    });
  });

  it('reports a message after earlier ones as a follow-up', () => {
    const earlier = userMessage();

    streamRun([userMessage()], threadWith([earlier]));

    expect(trackedEvent('run_started')).toMatchObject({
      thread_turn: 'follow_up',
    });
  });

  it('does not report a run whose stream closed before the run ended', () => {
    const tracker = createTracker(threadWith([]));
    tracker.observeMessage(userMessage());

    tracker.trackDelivered();

    expect(trackedEvent('ai_output_delivered')).toBeUndefined();
  });
});
