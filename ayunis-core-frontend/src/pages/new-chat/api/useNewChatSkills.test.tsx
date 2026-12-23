import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useNewChatSkills } from './useNewChatSkills';

const mocks = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@ayunis/api-client/request', () => ({
  customAxiosInstance: mocks.request,
}));

const personalSkills = {
  data: [
    { id: 'personal', name: 'Personal Skill', isActive: true, isPinned: true },
    {
      id: 'unpinned-personal',
      name: 'Unpinned',
      isActive: true,
      isPinned: false,
    },
    { id: 'inactive-personal', name: 'Off', isActive: false, isPinned: false },
  ],
  pagination: { limit: 100, offset: 0, total: 3 },
};

function workspaceContext(workspaceId: string) {
  return {
    skills: [
      {
        id: `${workspaceId}-pin`,
        name: workspaceId,
        isActive: true,
        isPinned: true,
      },
      { id: 'inactive', name: 'Inactive', isActive: false, isPinned: false },
      { id: 'unpinned', name: 'Unpinned', isActive: true, isPinned: false },
    ],
  };
}

function renderSkills(workspaceId: string | null) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(({ id }: { id: string | null }) => useNewChatSkills(id), {
    wrapper,
    initialProps: { id: workspaceId },
  });
}

beforeEach(() => {
  mocks.request.mockReset();
  mocks.request.mockImplementation(({ url }: { url: string }) => {
    const workspace = /^\/workspaces\/([^/]+)\/context$/.exec(url)?.[1];
    return Promise.resolve(
      workspace ? workspaceContext(workspace) : personalSkills,
    );
  });
});
afterEach(cleanup);

describe('useNewChatSkills', () => {
  it('offers the active personal skills and the active skills of the workspace, with their pins', async () => {
    const { result } = renderSkills('project-a');

    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.items).toEqual([
      { id: 'personal', name: 'Personal Skill', isPinned: true },
      { id: 'unpinned-personal', name: 'Unpinned', isPinned: false },
      {
        id: 'project-a-pin',
        name: 'project-a',
        isPinned: true,
        workspaceId: 'project-a',
      },
      {
        id: 'unpinned',
        name: 'Unpinned',
        isPinned: false,
        workspaceId: 'project-a',
      },
    ]);
  });

  it('replaces the workspace skills when the workspace changes and drops them when it is cleared', async () => {
    const { result, rerender } = renderSkills('project-a');
    await waitFor(() => expect(result.current.items).toHaveLength(4));

    rerender({ id: 'project-b' });
    await waitFor(() =>
      expect(result.current.items.map(({ id }) => id)).toContain(
        'project-b-pin',
      ),
    );
    expect(result.current.items.map(({ id }) => id)).not.toContain(
      'project-a-pin',
    );

    rerender({ id: null });
    expect(result.current.items.map(({ id }) => id)).toEqual([
      'personal',
      'unpinned-personal',
    ]);
  });

  it('does not load a workspace context without a selected workspace', async () => {
    const { result } = renderSkills(null);
    await waitFor(() => expect(result.current.status).toBe('ready'));

    expect(mocks.request).toHaveBeenCalledOnce();
  });

  it('reports an error when the workspace skills cannot be loaded', async () => {
    mocks.request.mockImplementation(({ url }: { url: string }) =>
      url.includes('/context')
        ? Promise.reject(new Error('Unavailable'))
        : Promise.resolve(personalSkills),
    );
    const { result } = renderSkills('project-a');

    await waitFor(() => expect(result.current.status).toBe('error'));
  });
});
