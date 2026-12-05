import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getThreadsControllerFindOneQueryKey,
  getWorkspaceMembersControllerListQueryKey,
} from '@ayunis/api-client/endpoints';
import type { GetThreadResponseDto } from '@ayunis/api-client/schemas';
import {
  ProductiveOutcomeProvider,
  useTrackProductiveOutcome,
} from './openpanel-outcomes';

const client = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock('@/shared/lib/openpanel', () => ({ openPanel: client }));

const anonymousWorkspaceThread = {
  id: 'thread-1',
  workspaceId: 'workspace-1',
  isAnonymous: true,
  mode: 'max',
  origin: { kind: 'chat' },
  knowledgeBases: [{ id: 'kb-1', name: 'Satzungen' }],
  sources: [],
  mcpIntegrations: [],
  messages: [
    {
      id: 'assistant-1',
      role: 'assistant',
      content: [{ type: 'tool_use', id: 'doc', name: 'create_document' }],
    },
    {
      id: 'tool-1',
      role: 'tool',
      content: [{ type: 'tool_result', toolId: 'doc', result: 'Created' }],
    },
  ],
} as unknown as GetThreadResponseDto;

const surfaceTools = new Map([['create_document', { createsArtifact: true }]]);

function renderInChat(queryClient: QueryClient) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <ProductiveOutcomeProvider
        threadId="thread-1"
        surfaceTools={surfaceTools}
      >
        {children}
      </ProductiveOutcomeProvider>
    </QueryClientProvider>
  );
  return renderHook(() => useTrackProductiveOutcome(), { wrapper });
}

describe('productive outcome tracking', () => {
  beforeEach(() => {
    client.track.mockReset().mockResolvedValue(undefined);
  });

  it("sends an outcome in an anonymous workspace chat with a knowledge base with that context and the thread's tool use, classified by the page's tools", () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(
      getThreadsControllerFindOneQueryKey('thread-1'),
      anonymousWorkspaceThread,
    );
    const { result } = renderInChat(queryClient);

    result.current({
      outcome_type: 'answer_copied',
      output_type: 'answer',
      method: 'button',
    });

    expect(client.track.mock.calls).toEqual([
      [
        'productive_outcome',
        {
          workspace_context: true,
          anonymous_mode: true,
          has_knowledge_base: true,
          has_source: false,
          has_integration: false,
          mode: 'max',
          origin: 'chat',
          knowledge_base_uses: 0,
          source_uses: 0,
          recording_uses: 0,
          oparl_uses: 0,
          internet_search_uses: 0,
          integration_uses: 0,
          skill_uses: 0,
          artifact_uses: 1,
          code_execution_uses: 0,
          memory_uses: 0,
          chat_history_uses: 0,
          outcome_type: 'answer_copied',
          output_type: 'answer',
          method: 'button',
        },
      ],
    ]);
  });

  it("reports a shared workspace once the members of the chat's workspace are loaded", () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(
      getThreadsControllerFindOneQueryKey('thread-1'),
      anonymousWorkspaceThread,
    );
    queryClient.setQueryData(
      getWorkspaceMembersControllerListQueryKey('workspace-1'),
      [{ userId: 'user-1' }, { userId: 'user-2' }],
    );
    const { result } = renderInChat(queryClient);

    result.current({ outcome_type: 'code_copied', output_type: 'code' });

    expect(client.track.mock.calls[0][1]).toMatchObject({
      workspace_context: true,
      shared_workspace: true,
    });
  });

  it('omits the interaction context and tool use counts while the thread is not loaded', () => {
    const { result } = renderInChat(new QueryClient());

    result.current({ outcome_type: 'code_copied', output_type: 'code' });

    expect(client.track.mock.calls).toEqual([
      [
        'productive_outcome',
        { outcome_type: 'code_copied', output_type: 'code' },
      ],
    ]);
  });

  it('sends nothing for an outcome outside a chat', () => {
    const { result } = renderHook(() => useTrackProductiveOutcome());

    result.current({
      outcome_type: 'answer_copied',
      output_type: 'answer',
      method: 'selection',
    });

    expect(client.track).not.toHaveBeenCalled();
  });
});
