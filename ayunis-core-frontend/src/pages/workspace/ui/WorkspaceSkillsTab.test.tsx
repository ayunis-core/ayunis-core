import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkspaceSkillsTab } from './WorkspaceSkillsTab';

const store = vi.hoisted(() => ({
  skills: [] as string[],
  failingOffset: undefined as number | undefined,
}));

function skillRow(name: string) {
  return {
    id: name,
    name,
    shortDescription: '',
    isActive: false,
    isPinned: false,
  };
}

vi.mock('@/pages/workspace/api/useWorkspaceSkills', () => ({
  useWorkspaceSkills: (
    _workspaceId: string,
    { limit, offset }: { limit: number; offset: number },
  ) => {
    const query = useQuery({
      queryKey: ['skills', offset],
      queryFn: () =>
        offset === store.failingOffset
          ? Promise.reject(new Error('request failed'))
          : Promise.resolve({
              data: store.skills.slice(offset, offset + limit).map(skillRow),
              pagination: { limit, offset, total: store.skills.length },
            }),
    });
    return {
      skills: query.data?.data ?? [],
      pagination: query.data?.pagination,
      isLoading: query.isLoading,
    };
  },
}));

vi.mock('@/pages/workspace/api/useWorkspaceContextActions', () => ({
  useWorkspaceContextActions: () => {
    const queryClient = useQueryClient();
    const deleteSkill = useMutation({
      mutationFn: (skillId: string) => {
        store.skills = store.skills.filter((name) => name !== skillId);
        return Promise.resolve();
      },
      onSuccess: () => queryClient.invalidateQueries(),
    });
    return { deleteSkill: deleteSkill.mutate, isChangingSkillState: false };
  },
}));

vi.mock('@/widgets/resource-create-dialog', () => ({
  SkillCreateDialog: () => null,
}));

vi.mock('@/widgets/onboarding', () => ({
  OnboardingTourTarget: ({ children }: { children: React.ReactNode }) =>
    children,
  TOUR_TARGET: { workspaceSkill: 'workspace-skill' },
}));

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

function renderTab() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <WorkspaceSkillsTab workspaceId="workspace-1" canManage />
    </QueryClientProvider>,
  );
  return queryClient;
}

function skillNames(count: number): string[] {
  return Array.from({ length: count }, (_, index) => `Skill ${index + 1}`);
}

describe('WorkspaceSkillsTab', () => {
  beforeEach(() => {
    store.skills = skillNames(21);
    store.failingOffset = undefined;
  });
  afterEach(cleanup);

  async function deleteOnlySkillOfPageTwo() {
    fireEvent.click(await screen.findByRole('button', { name: '2' }));
    fireEvent.click(
      await screen.findByTestId('workspace-skill-delete-Skill 21'),
    );
    await waitFor(() => expect(screen.queryByText('Skill 21')).toBeNull());
  }

  it('offers the way back instead of an empty state when a later page is emptied', async () => {
    renderTab();
    await deleteOnlySkillOfPageTwo();

    expect(screen.queryByText('context.skills.emptyTitle')).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: 'common.pagination.previous' }),
    );
    expect(await screen.findByText('Skill 20')).toBeTruthy();
  });

  it('shows a skill created afterwards on the page the user stayed on', async () => {
    const queryClient = renderTab();
    await deleteOnlySkillOfPageTwo();

    store.skills = [...store.skills, 'Skill 22'];
    await act(() => queryClient.invalidateQueries());

    expect(await screen.findByText('Skill 22')).toBeTruthy();
  });

  it('shows the empty state once the workspace has no skills left', async () => {
    store.skills = ['Skill 1'];
    renderTab();
    fireEvent.click(
      await screen.findByTestId('workspace-skill-delete-Skill 1'),
    );

    expect(await screen.findByText('context.skills.emptyTitle')).toBeTruthy();
  });

  it('lets users return to page one when the entire list is cleared on a later page', async () => {
    const queryClient = renderTab();
    fireEvent.click(await screen.findByRole('button', { name: '2' }));
    await screen.findByText('Skill 21');

    store.skills = [];
    await act(() => queryClient.invalidateQueries());
    await waitFor(() => expect(screen.queryByText('Skill 21')).toBeNull());

    fireEvent.click(
      screen.getByRole('button', { name: 'common.pagination.previous' }),
    );
    expect(await screen.findByText('context.skills.emptyTitle')).toBeTruthy();
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  it('shows the empty state when a later page fails to load', async () => {
    store.failingOffset = 20;
    renderTab();
    fireEvent.click(await screen.findByRole('button', { name: '2' }));

    expect(await screen.findByText('context.skills.emptyTitle')).toBeTruthy();
  });
});
