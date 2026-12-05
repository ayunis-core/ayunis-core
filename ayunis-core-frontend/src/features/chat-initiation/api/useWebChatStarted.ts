import { useNavigate } from '@tanstack/react-router';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  getThreadsControllerFindAllQueryKey,
  getThreadsControllerFindOneQueryKey,
  getWorkspacesControllerFindAllQueryKey,
  getWorkspacesControllerFindOneQueryKey,
} from '@ayunis/api-client/endpoints';
import type { ChatStarted } from '@ayunis/chat/surface';
import { chatStartedProperties } from '@ayunis/analytics/openpanel';
import { trackOpenPanelEvent } from '@/shared/lib/openpanel-events';
import { withLoadedWorkspaceMemberCount } from '@/shared/lib/openpanel-workspace-members';

async function trackChatStarted(
  queryClient: QueryClient,
  started: ChatStarted,
): Promise<void> {
  const thread = await withLoadedWorkspaceMemberCount(
    queryClient,
    started.thread,
  );
  trackOpenPanelEvent(
    'chat_started',
    chatStartedProperties({ ...started, thread }),
  );
  if (started.origin?.kind === 'onboarding') {
    trackOpenPanelEvent('onboarding_chat_started', {
      stage: started.origin.stage,
    });
  }
}

/** Opens a chat the package started, once its new-chat screen has settled. */
export function useWebChatStarted(): (started: ChatStarted) => void {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return (started) => {
    void started.settled.then((stands) => {
      if (!stands) return;
      const { id, workspaceId } = started.thread;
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
      void trackChatStarted(queryClient, started);
      void navigate({ to: '/chats/$threadId', params: { threadId: id } });
    });
  };
}
