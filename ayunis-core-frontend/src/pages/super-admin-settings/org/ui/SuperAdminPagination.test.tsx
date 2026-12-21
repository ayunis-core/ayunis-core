import type { ReactNode } from 'react';
import { cleanup, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { afterEach, expect, it, vi } from 'vitest';
import SuperAdminSettingsOrgPage from './Page';

vi.mock('@/pages/super-admin-settings/super-admin-settings-layout', () => ({
  default: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('@/widgets/confirmation-modal', () => ({
  useConfirmation: () => ({ confirm: vi.fn() }),
}));

const createdAt = '2026-01-01T00:00:00Z';

function Organization() {
  return (
    <SuperAdminSettingsOrgPage
      org={{
        id: 'org-id',
        name: 'Town',
        archived: false,
        hideIndividualUsage: false,
        createdAt,
        lifecycleStatus: 'paying',
      }}
      initialTab="users"
      users={[
        {
          id: 'member',
          name: 'Member',
          email: 'member@example.org',
          role: 'user',
          orgId: 'org-id',
          createdAt,
        },
      ]}
      usersCurrentPage={4}
      usersPagination={{ limit: 25, offset: 75, total: 125 }}
      usersSort={{}}
      usersSearch="active"
      invites={[]}
      invitesPagination={{ limit: 10, offset: 10, total: 50 }}
      invitesCurrentPage={2}
      invitesSearch="pending"
      invitesSort={{}}
      subscription={null}
      trial={null}
    />
  );
}

function renderOrganization() {
  const root = createRootRoute();
  const authenticated = createRoute({
    getParentRoute: () => root,
    id: '_authenticated',
  });
  const org = createRoute({
    getParentRoute: () => authenticated,
    path: 'super-admin-settings/orgs/$id',
    component: Organization,
  });
  const router = createRouter({
    routeTree: root.addChildren([authenticated.addChildren([org])]),
    history: createMemoryHistory({
      initialEntries: [
        '/super-admin-settings/orgs/org-id?tab=users&usersPage=4&usersSearch=active&invitesPage=2&invitesSearch=pending',
      ],
    }),
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

afterEach(cleanup);

it.each([
  { table: 'users', current: '4', usersPage: '3', invitesPage: '2' },
  { table: 'invitations', current: '2', usersPage: '4', invitesPage: '3' },
])(
  'keeps the other page and both searches when paging $table',
  async ({ current, usersPage, invitesPage }) => {
    renderOrganization();
    const active = await screen.findByRole('link', {
      name: current,
      current: 'page',
    });
    const nav = active.closest('nav');
    if (!nav) throw new Error('Missing pagination');
    const target = within(nav).getByRole<HTMLAnchorElement>('link', {
      name: '3',
    });
    const url = new URL(target.href);
    expect(url.pathname).toBe('/super-admin-settings/orgs/org-id');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      tab: 'users',
      usersPage,
      usersSearch: 'active',
      invitesPage,
      invitesSearch: 'pending',
    });
  },
);
