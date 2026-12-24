import { useNavigate } from '@tanstack/react-router';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  getNotificationsControllerFindOneQueryKey,
  getThreadsControllerFindAllQueryKey,
  getThreadsControllerFindOneQueryKey,
  getWorkspacesControllerFindAllQueryKey,
  getWorkspacesControllerFindOneQueryKey,
} from '@ayunis/api-client/endpoints';
import type { NotificationResponseDto } from '@ayunis/api-client/schemas';
import type { ChatCreatedThread } from '@ayunis/chat/engine';
import type { ChatStartOrigin } from '@/features/chat-initiation/model/chat-start-origin';
import {
  threadInteractionContext,
  trackOpenPanelEvent,
} from '@/shared/lib/openpanel-events';

/** The origin only holds the notification's ID; its page has the notification loaded. */
function chatStartSource(queryClient: QueryClient, origin?: ChatStartOrigin) {
  if (origin?.kind === 'notification') {
    const type = queryClient.getQueryData<NotificationResponseDto>(
      getNotificationsControllerFindOneQueryKey(origin.notificationId),
    )?.type;
    return {
      started_from: 'notification' as const,
      ...(type && { notification_type: type }),
    };
  }
  if (origin?.kind === 'release_note') {
    return {
      started_from: 'release_note' as const,
      release_note_id: origin.releaseNoteId,
    };
  }
  return {};
}

function trackChatStarted(
  queryClient: QueryClient,
  { thread, sources, options, skillId }: ChatCreatedThread,
): void {
  const origin = options.thread?.origin;
  trackOpenPanelEvent('chat_started', {
    ...threadInteractionContext({
      ...thread,
      sources,
      knowledgeBases: options.knowledgeBases ?? [],
      mcpIntegrations: options.integrations ?? [],
    }),
    has_skill: Boolean(skillId),
    ...chatStartSource(queryClient, origin),
  });
  if (origin?.kind === 'onboarding') {
    trackOpenPanelEvent('onboarding_chat_started', { stage: origin.stage });
  }
}

/** Opens a chat the package created, which it reports once its new chat has settled. */
export function useWebChatCreated(): (created: ChatCreatedThread) => void {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return (created) => {
    const { id, workspaceId } = created.thread;
    void queryClient.invalidateQueries({
      queryKey: getThreadsControllerFindAllQueryKey(),
    });
    void queryClient.invalidateQueries({
      queryKey: getThreadsControllerFindOneQueryKey(id),
    });
    if (workspaceId) {
      // The workspace list is ordered by chat activity, so it must refetch.
      void queryClient.invalidateQueries({
        queryKey: getWorkspacesControllerFindAllQueryKey(),
      });
      void queryClient.invalidateQueries({
        queryKey: getWorkspacesControllerFindOneQueryKey(workspaceId),
      });
    }
    trackChatStarted(queryClient, created);
    void navigate({ to: '/chats/$threadId', params: { threadId: id } });
  };
}
