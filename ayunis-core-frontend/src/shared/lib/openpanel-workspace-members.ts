import { useQuery, type QueryClient } from '@tanstack/react-query';
import {
  getWorkspaceMembersControllerListQueryKey,
  getWorkspaceMembersControllerListQueryOptions,
} from '@ayunis/api-client/endpoints';
import type { WorkspaceMemberResponseDto } from '@ayunis/api-client/schemas';
import type { WorkspaceMemberCount } from '@ayunis/analytics/openpanel';

type WorkspaceThread = { readonly workspaceId: string | null };

/**
 * Loads the members of a chat's workspace, so the chat's OpenPanel events can
 * tell a shared workspace. The members page shares the query.
 */
export function useWorkspaceMembersForTracking(
  workspaceId: string | null,
): void {
  useQuery({
    ...getWorkspaceMembersControllerListQueryOptions(workspaceId ?? ''),
    enabled: workspaceId !== null,
  });
}

/** The thread with its workspace's member count, if the members are loaded. */
export function withWorkspaceMemberCount<Thread extends WorkspaceThread>(
  queryClient: QueryClient,
  thread: Thread | undefined,
): (Thread & WorkspaceMemberCount) | undefined {
  if (!thread?.workspaceId) return thread;
  const members = queryClient.getQueryData<WorkspaceMemberResponseDto[]>(
    getWorkspaceMembersControllerListQueryKey(thread.workspaceId),
  );
  return members ? { ...thread, workspaceMemberCount: members.length } : thread;
}

/** Like `withWorkspaceMemberCount`, loading the members first if needed. */
export async function withLoadedWorkspaceMemberCount<
  Thread extends WorkspaceThread,
>(
  queryClient: QueryClient,
  thread: Thread,
): Promise<Thread & WorkspaceMemberCount> {
  if (!thread.workspaceId) return thread;
  try {
    const members = await queryClient.query(
      getWorkspaceMembersControllerListQueryOptions(thread.workspaceId),
    );
    return { ...thread, workspaceMemberCount: members.length };
  } catch {
    return thread;
  }
}
