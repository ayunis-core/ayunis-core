import { createContext, useContext } from 'react';
import type { GetThreadsResponseDtoItem } from '@ayunis/api-client/schemas';
import type { useHistory } from '#/engine/index.ts';

/** What the history's parts share: the page, deletion and how a chat opens. */
export interface HistoryScope {
  readonly history: ReturnType<typeof useHistory>;
  readonly deletingId: string | undefined;
  readonly deleteThread: (threadId: string) => void;
  readonly onSelect: (threadId: string) => void;
  readonly hrefFor?: (threadId: string) => string | undefined;
}

export const HistoryScopeContext = createContext<HistoryScope | null>(null);

export function useHistoryScope(): HistoryScope {
  const scope = useContext(HistoryScopeContext);
  if (!scope) throw new Error('Render the history parts inside History.Root');
  return scope;
}

/** The chat a history item shows. */
export interface HistoryItemState {
  readonly chat: GetThreadsResponseDtoItem;
  readonly deleting: boolean;
}

export const HistoryItemContext = createContext<HistoryItemState | null>(null);

/** The chat of the surrounding history item, e.g. for an action on its row. */
export function useHistoryItem(): HistoryItemState {
  const item = useContext(HistoryItemContext);
  if (!item) throw new Error('Render the item parts inside History.List');
  return item;
}
