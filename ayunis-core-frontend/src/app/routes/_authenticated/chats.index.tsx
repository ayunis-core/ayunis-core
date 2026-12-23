import { createFileRoute } from '@tanstack/react-router';
import { z } from 'zod';
import { chatHistoryQuery } from '@ayunis/chat/surface';
import { ChatsPage } from '@/pages/chats';
import { userChatClient } from '@/features/chat-surface';
import { searchParamString } from '@/shared/lib/search-params';

const searchSchema = z.object({
  search: searchParamString.optional(),
  workspaceIds: z.array(z.string()).optional().catch(undefined),
  page: z.number().min(1).optional().catch(1),
});

export const Route = createFileRoute('/_authenticated/chats/')({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => search,
  // The package history loads the same page; loading it first keeps the page
  // from showing a loading state on navigation.
  loader: async ({
    deps: { search, workspaceIds, page = 1 },
    context: { queryClient, user },
  }) => {
    await queryClient.query(
      chatHistoryQuery(userChatClient, { search, workspaceIds, page }),
    );
    return {
      search,
      workspaceIds,
      page,
      sessionKey: JSON.stringify([user.id, user.orgId]),
    };
  },
  component: RouteComponent,
});

function RouteComponent() {
  const { search, workspaceIds, page, sessionKey } = Route.useLoaderData();
  return (
    <ChatsPage
      sessionKey={sessionKey}
      search={search}
      workspaceIds={workspaceIds}
      page={page}
    />
  );
}
