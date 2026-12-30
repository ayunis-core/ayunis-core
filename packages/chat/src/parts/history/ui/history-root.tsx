import { useLayoutEffect, type ReactNode } from 'react';
import { useHistory, type HistoryOptions } from '#/engine/index.ts';
import { useDeleteHistoryChat } from '#/features/thread-actions/index.ts';
import { HistoryScopeContext } from '#/parts/history/model/history-scope.ts';

export interface HistoryRootProps extends HistoryOptions {
  readonly children?: ReactNode;
  readonly onSelect: (threadId: string) => void;
  /** A chat's address, so its link can also open in a new tab. */
  readonly hrefFor?: (threadId: string) => string | undefined;
  /**
   * Whether the user has no chats at all, so the host can frame that as a
   * full-screen message instead of a list.
   */
  readonly onEmptyChange?: (empty: boolean) => void;
  readonly onThreadDeleted?: (threadId: string) => void;
}

/**
 * The session's chats, a page at a time. The parts below show the page and
 * its states; deleting a chat stops its run in the session. Without
 * `pagination`, the page starts over when the search or filter changes.
 */
export function Root(props: HistoryRootProps) {
  return (
    <HistoryPage
      key={JSON.stringify([
        props.search ?? '',
        props.workspaceIds ?? [],
        props.filters ?? {},
      ])}
      {...props}
    />
  );
}

function HistoryPage({
  children,
  onSelect,
  hrefFor,
  onEmptyChange,
  onThreadDeleted,
  ...options
}: HistoryRootProps) {
  const history = useHistory(options);
  const deletion = useDeleteHistoryChat(onThreadDeleted);
  useLayoutEffect(() => {
    onEmptyChange?.(history.empty);
  }, [history.empty, onEmptyChange]);
  return (
    <HistoryScopeContext.Provider
      value={{
        history,
        deletingId: deletion.deletingId,
        deleteThread: deletion.deleteThread,
        onSelect,
        hrefFor,
      }}
    >
      {children}
    </HistoryScopeContext.Provider>
  );
}
