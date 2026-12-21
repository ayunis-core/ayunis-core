import type { ReactNode } from 'react';
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterContextProvider,
} from '@tanstack/react-router';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TeamDetailPage } from './TeamDetailPage';

const state = vi.hoisted(() => ({ isAdmin: true }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@/pages/admin-settings/admin-settings-layout', () => ({
  default: ({
    children,
    action,
  }: {
    children: ReactNode;
    action: ReactNode;
  }) => (
    <>
      {action}
      {children}
    </>
  ),
}));
vi.mock('@/features/permissions', () => ({
  useAuthorization: () => ({ hasRole: () => state.isAdmin }),
  TeamPermissionGate: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('@/features/credit-limits', () => ({
  useHasCreditBudget: (enabled: boolean) => enabled,
}));
vi.mock('@/widgets/onboarding', () => ({
  OnboardingTourTarget: ({ children }: { children: ReactNode }) => children,
  TOUR_TARGET: {},
}));
vi.mock('./TeamMembersList', () => ({
  TeamMembersList: () => <p>Team members</p>,
}));
vi.mock('./AddTeamMemberDialog', () => ({ AddTeamMemberDialog: () => null }));
vi.mock('./TeamCreditLimitCard', () => ({
  TeamCreditLimitCard: () => <button>Credit limit</button>,
}));

function TeamRouter({ children }: Readonly<{ children: ReactNode }>) {
  const router = createRouter({
    routeTree: createRootRoute(),
    history: createMemoryHistory({
      initialEntries: ['/admin-settings/teams/team-id'],
    }),
  });
  return (
    <RouterContextProvider router={router}>{children}</RouterContextProvider>
  );
}

const props = {
  team: {
    id: 'team-id',
    name: 'Finance',
    orgId: 'org-id',
    createdAt: '',
    updatedAt: '',
    modelOverrideEnabled: false,
  },
  membersResponse: { data: [], pagination: { limit: 50, offset: 0, total: 0 } },
};
afterEach(cleanup);
beforeEach(() => {
  state.isAdmin = true;
});

describe('team policy shortcuts', () => {
  it('links to centralized policies instead of exposing policy tabs', () => {
    render(<TeamDetailPage {...props} />, { wrapper: TeamRouter });
    expect(screen.getByTestId('team-manage-models').getAttribute('href')).toBe(
      '/admin-settings/models/teams/team-id',
    );
    expect(screen.getByRole('button', { name: 'Credit limit' })).toBeTruthy();
    expect(screen.queryByTestId('team-models-tab')).toBeNull();
    expect(screen.getByText('Team members')).toBeTruthy();
  });

  it('keeps membership management but hides policy links for non-admins', () => {
    state.isAdmin = false;
    render(<TeamDetailPage {...props} />, { wrapper: TeamRouter });
    expect(screen.getByText('Team members')).toBeTruthy();
    expect(screen.queryByTestId('team-manage-models')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Credit limit' })).toBeNull();
  });

  it('lets admins reach team members beyond the first page', () => {
    render(
      <TeamDetailPage
        {...props}
        membersResponse={{
          data: [],
          pagination: { limit: 50, offset: 50, total: 111 },
        }}
      />,
      { wrapper: TeamRouter },
    );

    expect(
      screen.getByRole('link', { current: 'page' }).getAttribute('href'),
    ).toBe('/admin-settings/teams/team-id?page=2');
    expect(screen.getByRole('link', { name: '3' }).getAttribute('href')).toBe(
      '/admin-settings/teams/team-id?page=3',
    );
  });
});
