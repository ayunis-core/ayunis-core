import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GetThreadResponseDto } from '@ayunis/api-client/schemas';
import type * as Analytics from '@ayunis/analytics/openpanel';
import type { RunRequestObserver } from '@ayunis/chat/runs';

type RunEvent = Parameters<NonNullable<RunRequestObserver['onEvent']>>[0];
type RunOutcome = Parameters<NonNullable<RunRequestObserver['onComplete']>>[0];
import {
  observeRunFunnel,
  trackMessageCopied,
  trackPaneOpened,
} from './openpanel';

vi.hoisted(() => {
  Object.assign(window, {
    __RUNTIME_CONFIG__: {
      VITE_OPENPANEL_API_URL: 'https://analytics.test',
      VITE_OPENPANEL_CLIENT_ID: 'client',
    },
  });
});

// Outside a production build the client sends nothing.
vi.mock('@ayunis/analytics/openpanel', async (importOriginal) => {
  const actual = await importOriginal<typeof Analytics>();
  return {
    ...actual,
    createOpenPanel: (setup: Parameters<typeof actual.createOpenPanel>[0]) =>
      actual.createOpenPanel({ ...setup, production: true }),
  };
});

type Sent = {
  url: string;
  type: string;
  name?: string;
  profileId?: string;
  properties?: Record<string, unknown>;
};

const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(
  () => Promise.resolve(new Response('{}')),
);

async function sent(): Promise<Sent[]> {
  await new Promise((resolve) => setTimeout(resolve, 0));
  return fetchMock.mock.calls.map(([url, init]) => {
    const { type, payload } = JSON.parse(init.body as string) as {
      type: string;
      payload: Omit<Sent, 'url' | 'type'>;
    };
    return { url, type, ...payload };
  });
}

const thread = {
  id: 'thread-1',
  workspaceId: null,
  isAnonymous: false,
  mode: 'auto',
  origin: { kind: 'chat' },
  knowledgeBases: [],
  sources: [],
  mcpIntegrations: [],
  messages: [],
} as unknown as GetThreadResponseDto;

function message(
  id: string,
  role: 'user' | 'assistant' | 'tool',
  content: readonly Record<string, unknown>[],
) {
  return {
    type: 'message',
    message: { id, threadId: thread.id, role, createdAt: '', content },
  };
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  fetchMock.mockClear();
  vi.unstubAllGlobals();
});

describe(trackPaneOpened.name, () => {
  it('sends addin_opened from the Outlook surface to the deployment configured at runtime, under the user UUID only', async () => {
    trackPaneOpened({
      id: 'user-uuid',
      orgId: 'org-uuid',
      role: 'user',
      systemRole: 'customer',
    });

    const opened = (await sent()).find(({ name }) => name === 'addin_opened');
    expect(opened).toMatchObject({
      url: 'https://analytics.test/track',
      profileId: 'user-uuid',
      properties: { surface: 'outlook', role: 'user' },
    });
  });
});

describe(observeRunFunnel.name, () => {
  it('counts the Outlook draft tools as neither integrations nor artifacts', async () => {
    const observer = observeRunFunnel(() => thread)(
      { threadId: thread.id },
      false,
    );

    for (const event of [
      message('user-1', 'user', [{ type: 'text', text: 'Antworte' }]),
      message('assistant-1', 'assistant', [
        { type: 'tool_use', id: 'draft', name: 'outlook__draft_email' },
      ]),
      message('tool-1', 'tool', [
        { type: 'tool_result', toolId: 'draft', result: 'Shown' },
      ]),
      { type: 'session', streaming: false },
    ]) {
      observer.onEvent?.(event as RunEvent);
    }
    await observer.onComplete?.(
      { failed: false } as RunOutcome,
      new AbortController().signal,
    );

    const delivered = (await sent()).find(
      ({ name }) => name === 'ai_output_delivered',
    );
    expect(delivered?.properties).toMatchObject({
      surface: 'outlook',
      used_integration: false,
      created_artifact: false,
    });
  });
});

describe(trackMessageCopied.name, () => {
  it('reports a copied answer with the tool use of the whole thread, the Outlook draft tools not as integrations', async () => {
    const answered = {
      ...thread,
      messages: [
        message('user-1', 'user', [{ type: 'text', text: 'Antworte' }]),
        message('assistant-1', 'assistant', [
          { type: 'tool_use', id: 'read', name: 'outlook__read_email' },
          { type: 'tool_use', id: 'draft', name: 'outlook__draft_email' },
          { type: 'tool_use', id: 'kb', name: 'knowledge_query' },
        ]),
        message('tool-1', 'tool', [
          { type: 'tool_result', toolId: 'read', result: 'Mail' },
          { type: 'tool_result', toolId: 'draft', result: 'Shown' },
          { type: 'tool_result', toolId: 'kb', result: 'Satzung' },
        ]),
      ].map(({ message }) => message),
    } as unknown as GetThreadResponseDto;

    trackMessageCopied(answered, 'user', 'button');
    trackMessageCopied(answered, 'assistant', 'selection');

    const outcomes = (await sent()).filter(
      ({ name }) => name === 'productive_outcome',
    );
    expect(outcomes).toHaveLength(1);
    expect(outcomes[0]?.properties).toMatchObject({
      surface: 'outlook',
      outcome_type: 'answer_copied',
      method: 'selection',
      knowledge_base_uses: 1,
      integration_uses: 0,
      artifact_uses: 0,
    });
  });
});
