import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAddWorkspaceMembers } from './useAddWorkspaceMembers';
import { useUpdateWorkspaceMemberRole } from './useUpdateWorkspaceMemberRole';

const { request, openPanel, showError, showInfo, showSuccess } = vi.hoisted(
  () => ({
    request: vi.fn(),
    openPanel: { track: vi.fn() },
    showError: vi.fn(),
    showInfo: vi.fn(),
    showSuccess: vi.fn(),
  }),
);
vi.mock('@ayunis/api-client/request', () => ({ customAxiosInstance: request }));
vi.mock('@/shared/lib/openpanel', () => ({ openPanel }));
vi.mock('@/shared/lib/toast', () => ({ showError, showInfo, showSuccess }));
vi.mock('@tanstack/react-router', () => ({
  useRouter: () => ({ invalidate: vi.fn().mockResolvedValue(undefined) }),
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function member(userId: string) {
  return { userId, name: userId, email: `${userId}@example.org`, role: 'user' };
}

beforeEach(() => {
  vi.resetAllMocks();
  openPanel.track.mockResolvedValue(undefined);
});
afterEach(cleanup);

describe('workspace member tracking', () => {
  it('counts only the members an add added, not the ones who already were members', async () => {
    request.mockResolvedValue([member('anna'), member('ben')]);
    const { result } = renderHook(() => useAddWorkspaceMembers('project'), {
      wrapper,
    });

    act(() =>
      result.current.addWorkspaceMembers(['anna', 'ben', 'carla'], 'user'),
    );

    await waitFor(() => expect(showSuccess).toHaveBeenCalled());
    expect(openPanel.track.mock.calls).toEqual([
      ['workspace_members_added', { count: 2 }],
    ]);
  });

  it('sends nothing when an add skipped everyone as already a member', async () => {
    request.mockResolvedValue([]);
    const { result } = renderHook(() => useAddWorkspaceMembers('project'), {
      wrapper,
    });

    act(() => result.current.addWorkspaceMembers(['anna'], 'user'));

    await waitFor(() => expect(showInfo).toHaveBeenCalled());
    expect(openPanel.track).not.toHaveBeenCalled();
  });

  it("sends the member's new workspace role once the role was changed", async () => {
    request.mockResolvedValue(undefined);
    const { result } = renderHook(
      () => useUpdateWorkspaceMemberRole('project'),
      { wrapper },
    );

    act(() => result.current.updateWorkspaceMemberRole('anna', 'manager'));

    await waitFor(() => expect(showSuccess).toHaveBeenCalled());
    expect(openPanel.track.mock.calls).toEqual([
      ['workspace_member_role_changed', { workspace_role: 'manager' }],
    ]);
  });

  it('sends nothing when adding members or changing a role failed', async () => {
    request.mockRejectedValue(new Error('request failed'));
    const { result: add } = renderHook(
      () => useAddWorkspaceMembers('project'),
      { wrapper },
    );
    const { result: role } = renderHook(
      () => useUpdateWorkspaceMemberRole('project'),
      { wrapper },
    );

    act(() => add.current.addWorkspaceMembers(['anna'], 'user'));
    act(() => role.current.updateWorkspaceMemberRole('anna', 'admin'));

    await waitFor(() => expect(showError).toHaveBeenCalledTimes(2));
    expect(openPanel.track).not.toHaveBeenCalled();
  });
});
