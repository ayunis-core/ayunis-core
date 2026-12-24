import { anonymousModeDefaultQueryOptions } from '@/features/anonymous-mode-default';
import { createFileRoute, redirect } from '@tanstack/react-router';
import { z } from 'zod';
import { chatHistoryQuery } from '@ayunis/chat/engine';
import { WorkspacePage } from '@/pages/workspace';
import {
  workspacesControllerFindOne,
  getWorkspacesControllerFindOneQueryKey,
  modelsControllerIsEmbeddingModelEnabled,
  getModelsControllerIsEmbeddingModelEnabledQueryKey,
} from '@ayunis/api-client/endpoints';
import {
  defaultModelSelectionQueryOptions,
  toComposerValue,
} from '@/widgets/model-select-options';
import { userChatClient } from '@/features/chat-surface';
import { searchParamString } from '@/shared/lib/search-params';

const searchSchema = z.object({
  search: searchParamString.optional(),
  page: z.number().min(1).optional().catch(1),
  tab: z
    .enum([
      'chats',
      'artifacts',
      'skills',
      'knowledge',
      'recordings',
      'instructions',
    ])
    .optional()
    .catch('chats'),
});

const queryIsEmbeddingModelEnabledOptions = () => ({
  queryKey: getModelsControllerIsEmbeddingModelEnabledQueryKey(),
  queryFn: () => modelsControllerIsEmbeddingModelEnabled(),
});

export const Route = createFileRoute('/_authenticated/workspaces/$workspaceId')(
  {
    validateSearch: searchSchema,
    loaderDeps: ({ search: { search, page } }) => ({ search, page }),
    component: RouteComponent,
    loader: async ({
      params: { workspaceId },
      deps: { search, page = 1 },
      context: { queryClient },
    }) => {
      await queryClient.query(anonymousModeDefaultQueryOptions());

      const workspace = await queryClient
        .query({
          queryKey: getWorkspacesControllerFindOneQueryKey(workspaceId),
          queryFn: () => workspacesControllerFindOne(workspaceId),
        })
        .catch(() => {
          throw redirect({ to: '/workspaces' });
        });

      // The chats tab's history loads the same page; loading it first keeps
      // the tab from showing a loading state on navigation.
      const chats = await queryClient.query(
        chatHistoryQuery(userChatClient, {
          filters: { workspaceId },
          search,
          page,
        }),
      );

      const [defaultSelection] = await Promise.all([
        queryClient
          .query(defaultModelSelectionQueryOptions())
          .catch(() => null),
        queryClient
          .query(queryIsEmbeddingModelEnabledOptions())
          .catch(() => null),
      ]);

      return {
        workspace,
        chatCount: chats.pagination.total ?? chats.data.length,
        chatSearch: search,
        chatPage: page,
        selectedModelId: toComposerValue(defaultSelection),
      };
    },
  },
);

function RouteComponent() {
  const { tab = 'chats' } = Route.useSearch();
  const { workspace, chatCount, chatSearch, chatPage, selectedModelId } =
    Route.useLoaderData();
  return (
    <WorkspacePage
      key={workspace.id}
      workspace={workspace}
      activeTab={tab}
      chatCount={chatCount}
      chatSearch={chatSearch}
      chatPage={chatPage}
      selectedModelId={selectedModelId}
    />
  );
}
