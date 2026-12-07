import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ToolUseMessageContent } from '@/pages/chat/model/openapi';
import CreateSkillWidget from '@/pages/chat/ui/chat-widgets/CreateSkillWidget';
import { outcomeResult } from '@/pages/chat/ui/chat-widgets/useCardOutcome';

const { createSkill, threadWorkspace, submitToolResult, toolResults } =
  vi.hoisted(() => ({
    createSkill: vi.fn(),
    threadWorkspace: { id: null as string | null },
    submitToolResult: vi.fn(),
    toolResults: { canSubmit: true },
  }));

vi.mock('@ayunis/chat/tool-cards', () => ({
  useToolCallResult: () => ({
    canSubmit: toolResults.canSubmit,
    submit: submitToolResult,
  }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock('@/shared/lib/toast', () => ({
  showSuccess: vi.fn(),
  showError: vi.fn(),
}));

vi.mock('@/pages/chat/api/useThreadWorkspaceId', () => ({
  useThreadWorkspaceId: () => threadWorkspace.id,
}));

vi.mock('@ayunis/api-client', () => ({
  skillsControllerCreate: createSkill,
  getSkillsControllerFindAllQueryKey: (params: unknown) => ['/skills', params],
  getThreadAiContextControllerGetAiContextQueryKey: (id: string) => [
    `/threads/${id}/ai-context`,
  ],
  getWorkspaceContextControllerFindContextQueryKey: (id: string) => [
    `/workspaces/${id}/context`,
  ],
}));

function makeContent(): ToolUseMessageContent {
  return {
    type: 'tool_use',
    id: 'tc-1',
    name: 'create_skill',
    params: {
      name: 'Protokoll',
      short_description: 'Writes minutes',
      instructions: 'Summarise the meeting',
    },
  } as unknown as ToolUseMessageContent;
}

function renderWidget(result?: string) {
  const queryClient = new QueryClient();
  const invalidateQueries = vi.spyOn(queryClient, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  render(
    <CreateSkillWidget
      content={makeContent()}
      threadId="thread-id"
      result={result}
    />,
    { wrapper },
  );
  return { invalidateQueries };
}

describe('CreateSkillWidget', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    createSkill.mockResolvedValue({ id: 'skill-id' });
    threadWorkspace.id = null;
    toolResults.canSubmit = true;
  });

  it('creates a personal skill when the thread has no workspace', async () => {
    const { invalidateQueries } = renderWidget();

    fireEvent.click(screen.getByRole('button'));

    await waitFor(() => expect(createSkill).toHaveBeenCalled());
    expect(createSkill).toHaveBeenCalledWith(
      expect.objectContaining({ ownerType: 'personal' }),
    );
    expect(createSkill.mock.calls[0][0]).not.toHaveProperty('workspaceId');
    await waitFor(() =>
      expect(invalidateQueries).toHaveBeenCalledWith({
        queryKey: ['/skills', { ownerType: 'personal' }],
      }),
    );
  });

  it('hands the created skill back to the model, so the chat does not fall silent after the click', async () => {
    renderWidget();

    fireEvent.click(screen.getByRole('button'));

    await waitFor(() =>
      expect(submitToolResult).toHaveBeenCalledWith(
        { id: 'tc-1', name: 'create_skill' },
        outcomeResult('created', 'Protokoll'),
      ),
    );
  });

  it('cannot be confirmed while a run is active, since its outcome could not be handed back and the chat would stay silent', () => {
    toolResults.canSubmit = false;
    renderWidget();

    expect(screen.getByRole<HTMLButtonElement>('button').disabled).toBe(true);
  });

  it('posts nothing for a call that already has a result, such as one from before cards reported back', async () => {
    renderWidget('Tool execution is handled externally');

    fireEvent.click(screen.getByRole('button'));

    await waitFor(() => expect(createSkill).toHaveBeenCalled());
    expect(submitToolResult).not.toHaveBeenCalled();
  });

  it('shows a skill it reported as created as created, so it cannot be created twice', () => {
    renderWidget(outcomeResult('created', 'Protokoll'));

    expect(screen.getByRole<HTMLButtonElement>('button').disabled).toBe(true);
  });

  it('creates the skill in the thread workspace (AYC-939)', async () => {
    threadWorkspace.id = 'workspace-id';
    const { invalidateQueries } = renderWidget();

    fireEvent.click(screen.getByRole('button'));

    await waitFor(() => expect(createSkill).toHaveBeenCalled());
    expect(createSkill).toHaveBeenCalledWith(
      expect.objectContaining({
        ownerType: 'workspace',
        workspaceId: 'workspace-id',
      }),
    );
    await waitFor(() =>
      expect(invalidateQueries).toHaveBeenCalledWith({
        queryKey: [
          '/skills',
          { ownerType: 'workspace', workspaceId: 'workspace-id' },
        ],
      }),
    );
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['/threads/thread-id/ai-context'],
    });
    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['/workspaces/workspace-id/context'],
    });
  });
});
