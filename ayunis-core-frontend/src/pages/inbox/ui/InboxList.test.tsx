import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { InboxList } from './InboxList';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

afterEach(cleanup);

it('hides the pager until the notification count is known', () => {
  render(
    <InboxList
      notifications={[]}
      page={2}
      total={undefined}
      showRead={false}
    />,
  );
  expect(screen.queryByRole('navigation')).toBeNull();
});

it('keeps the open notification and filter when returning from an emptied inbox page', async () => {
  const root = createRootRoute();
  const inbox = createRoute({
    getParentRoute: () => root,
    path: 'inbox',
    component: () => (
      <InboxList
        notifications={[]}
        page={2}
        total={0}
        showRead={false}
        selectedId="n1"
      />
    ),
  });
  const notification = createRoute({
    getParentRoute: () => inbox,
    path: '$notificationId',
  });
  const router = createRouter({
    routeTree: root.addChildren([inbox.addChildren([notification])]),
    history: createMemoryHistory({
      initialEntries: ['/inbox/n1?type=routine&page=2'],
    }),
  });
  render(<RouterProvider router={router} />);
  const previous = await screen.findByRole<HTMLAnchorElement>('link', {
    name: 'common.pagination.previous',
  });
  const url = new URL(previous.href);
  expect(url.pathname).toBe('/inbox/n1');
  expect(url.searchParams.get('type')).toBe('routine');
  expect(url.searchParams.get('page')).toBe('1');
});
