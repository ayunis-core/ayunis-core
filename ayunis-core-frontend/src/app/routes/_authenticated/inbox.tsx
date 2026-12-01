import { createFileRoute, Outlet, useMatch } from '@tanstack/react-router';
import { z } from 'zod';
import { InboxPage, notificationsPageParams } from '@/pages/inbox';
import {
  getNotificationsControllerFindAllQueryKey,
  notificationsControllerFindAll,
} from '@ayunis/api-client/endpoints';
import { NotificationType } from '@ayunis/api-client/schemas';

const searchSchema = z.object({
  page: z.number().min(1).optional().catch(1),
  type: z.enum(NotificationType).optional().catch(undefined),
  showRead: z.boolean().optional().catch(undefined),
});

export const Route = createFileRoute('/_authenticated/inbox')({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => search,
  component: RouteComponent,
  loader: async ({
    deps: { page = 1, type, showRead = false },
    context: { queryClient },
  }) => {
    const params = notificationsPageParams(page, type, showRead);
    await queryClient.query({
      queryKey: getNotificationsControllerFindAllQueryKey(params),
      queryFn: () => notificationsControllerFindAll(params),
    });
    return { page, type, showRead };
  },
});

function RouteComponent() {
  const { page, type, showRead } = Route.useLoaderData();
  const selected = useMatch({
    from: '/_authenticated/inbox/$notificationId',
    shouldThrow: false,
  });
  return (
    <InboxPage
      page={page}
      type={type}
      showRead={showRead}
      selectedId={selected?.params.notificationId}
    >
      <Outlet />
    </InboxPage>
  );
}
