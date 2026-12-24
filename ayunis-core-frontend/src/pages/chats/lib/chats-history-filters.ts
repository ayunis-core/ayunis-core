import type { ChatHistoryFilters } from '@ayunis/chat/engine';

/** The workspaces the user filters their chats by; no filter without any. */
export function chatsHistoryFilters(
  workspaceIds: readonly string[] | undefined,
): ChatHistoryFilters | undefined {
  return workspaceIds?.length ? { workspaceIds: [...workspaceIds] } : undefined;
}
