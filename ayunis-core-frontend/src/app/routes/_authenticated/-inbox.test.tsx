import { QueryClient } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  findNotifications: vi.fn(),
}));

vi.mock('@/pages/inbox', () => ({
  InboxPage: () => null,
  InboxNoSelection: () => null,
  notificationsPageParams: (page: number, type?: string) => ({ page, type }),
}));
vi.mock('@ayunis/api-client/endpoints', () => ({
  notificationsControllerFindAll: mocks.findNotifications,
  getNotificationsControllerFindAllQueryKey: (params: unknown) => [
    'notifications',
    params,
  ],
}));

const { Route } = await import('./inbox');

function runRoute(type?: string): Promise<unknown> {
  const loader = Route.options.loader as (args: {
    deps: { page?: number; type?: string };
    context: { queryClient: QueryClient };
  }) => Promise<unknown>;
  return loader({
    deps: { type },
    context: { queryClient: new QueryClient() },
  });
}

describe('inbox route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.findNotifications.mockResolvedValue({ data: [], total: 0 });
  });

  it('filters by a notification type', async () => {
    await expect(runRoute('routine_error')).resolves.toEqual({
      page: 1,
      type: 'routine_error',
      showRead: false,
    });
  });
});
