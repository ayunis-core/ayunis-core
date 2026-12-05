import { describe, expect, it } from 'vitest';
import type { GetThreadResponseDto } from '@ayunis/api-client/schemas';
import { threadInteractionContext } from './catalogue';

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

  it('reports an individually picked model as mode "model"', () => {
    expect(threadInteractionContext({ ...thread, mode: null })).toMatchObject({
      mode: 'model',
    });
  });
});
