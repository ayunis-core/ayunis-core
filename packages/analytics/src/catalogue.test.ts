import { describe, expect, it } from 'vitest';
import type { GetThreadResponseDto } from '@ayunis/api-client/schemas';
import { chatOutcomeContext, threadInteractionContext } from './catalogue';

const thread = {
  workspaceId: null,
  isAnonymous: false,
  mode: 'auto',
  origin: { kind: 'chat' },
  knowledgeBases: [],
  sources: [],
  mcpIntegrations: [],
} satisfies Partial<GetThreadResponseDto>;

describe(threadInteractionContext.name, () => {
  it('omits every field of a thread that is not loaded instead of reporting false', () => {
    expect(threadInteractionContext(undefined)).toEqual({});
  });

  it('reports a workspace chat with attached knowledge in Auto', () => {
    expect(
      threadInteractionContext({
        ...thread,
        workspaceId: 'workspace-1',
        knowledgeBases: [{ id: 'kb-1' }],
      }),
    ).toEqual({
      workspace_context: true,
      anonymous_mode: false,
      has_knowledge_base: true,
      has_source: false,
      has_integration: false,
      mode: 'auto',
      origin: 'chat',
    });
  });

  it('reports a recording chat by its origin kind, never with the recording ID', () => {
    const context = threadInteractionContext({
      ...thread,
      origin: { kind: 'recording', recordingId: 'recording-1' },
    });

    expect(context).toMatchObject({ origin: 'recording' });
    expect(JSON.stringify(context)).not.toContain('recording-1');
  });

  it('reports a workspace as shared only from a known member count, never guessing it is not shared', () => {
    const inWorkspace = { ...thread, workspaceId: 'workspace-1' };

    expect(threadInteractionContext(inWorkspace)).not.toHaveProperty(
      'shared_workspace',
    );
    expect(
      threadInteractionContext({ ...inWorkspace, workspaceMemberCount: 1 }),
    ).toMatchObject({ shared_workspace: false });
    expect(
      threadInteractionContext({ ...inWorkspace, workspaceMemberCount: 3 }),
    ).toMatchObject({ shared_workspace: true });
  });

  it('omits shared_workspace for a chat outside a workspace', () => {
    expect(
      threadInteractionContext({ ...thread, workspaceMemberCount: 3 }),
    ).not.toHaveProperty('shared_workspace');
  });

  it('reports an individually picked model as mode "model"', () => {
    expect(threadInteractionContext({ ...thread, mode: null })).toMatchObject({
      mode: 'model',
    });
  });
});

describe(chatOutcomeContext.name, () => {
  const surfaceTools = new Map<string, unknown>([
    ['create_document', { createsArtifact: true }],
  ]);

  function exchange(id: string, name: string, result: string) {
    return [
      {
        id: `assistant-${id}`,
        role: 'assistant',
        content: [{ type: 'tool_use', id, name, params: {} }],
      },
      {
        id: `tool-${id}`,
        role: 'tool',
        content: [{ type: 'tool_result', toolId: id, toolName: name, result }],
      },
    ];
  }

  it('counts the tool calls of every run of the thread, not only the last one', () => {
    const messages = [
      { id: 'user-1', role: 'user', content: [] },
      ...exchange('kb', 'knowledge_query', 'Satzung § 3'),
      { id: 'user-2', role: 'user', content: [] },
      ...exchange('rec', 'recording_list_turns', 'Sitzung'),
      ...exchange('doc', 'create_document', 'Created'),
      ...exchange(
        'failed',
        'knowledge_query',
        'The run was aborted before this tool call was executed.',
      ),
    ] as unknown as GetThreadResponseDto['messages'];

    expect(chatOutcomeContext({ ...thread, messages }, surfaceTools)).toEqual({
      ...threadInteractionContext(thread),
      knowledge_base_uses: 1,
      source_uses: 0,
      recording_uses: 1,
      oparl_uses: 0,
      internet_search_uses: 0,
      integration_uses: 0,
      skill_uses: 0,
      artifact_uses: 1,
      code_execution_uses: 0,
      memory_uses: 0,
      chat_history_uses: 0,
    });
  });

  it('omits the counts of a thread that is not loaded instead of reporting 0', () => {
    expect(chatOutcomeContext(undefined, surfaceTools)).toEqual({});
  });
});
