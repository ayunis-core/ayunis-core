import type { GetThreadsResponseDtoItem } from '@ayunis/api-client/schemas';
import type {
  ChatFavorites,
  ChatViewConfig,
} from '#/shared/config/chat-config.ts';
import type { HistoryOptions } from '#/engine/index.ts';
import {
  HistoryPinButton,
  HistoryWorkspaceButton,
} from '#/widgets/history-list/index.ts';
import { History as Chats, useHistoryItem } from '#/parts/history/index.ts';

export type { HistoryPagination } from '#/engine/index.ts';

export interface HistoryProps extends HistoryOptions {
  readonly config: ChatViewConfig;
  readonly onSelect: (threadId: string) => void;
  /**
   * Whether the user has no chats at all, so the host can frame that as a
   * full-screen message instead of a list.
   */
  readonly onEmptyChange?: (empty: boolean) => void;
}

/**
 * The user's chats of the session's surface, a page at a time, each opening
 * through `onSelect`. The package loads them and handles deletion, stopping
 * a deleted chat's run in the session; pinning and moving show when
 * `favorites` and `workspaces` are passed.
 */
export function History({ config, ...props }: HistoryProps) {
  const { favorites, events } = config;
  const { hrefFor } = events;
  return (
    <Chats.Root
      key={config.sessionKey}
      {...props}
      hrefFor={hrefFor && ((threadId) => hrefFor({ kind: 'thread', threadId }))}
      onThreadDeleted={events.onThreadDeleted}
    >
      <Chats.LoadError />
      <Chats.Loading />
      <Chats.Empty onNewChat={events.onNewChat} />
      <Chats.List
        order={favorites && ((chats) => favoritesFirst(chats, favorites))}
      >
        <HistoryRow config={config} />
      </Chats.List>
      <Chats.Pagination compact={config.layout === 'narrow'} />
    </Chats.Root>
  );
}

function HistoryRow({ config }: Readonly<{ config: ChatViewConfig }>) {
  const { chat } = useHistoryItem();
  return (
    <Chats.Item>
      {config.favorites && (
        <HistoryPinButton favorites={config.favorites} threadId={chat.id} />
      )}
      {config.workspaces && (
        <HistoryWorkspaceButton workspaces={config.workspaces} chat={chat} />
      )}
    </Chats.Item>
  );
}

function favoritesFirst(
  chats: readonly GetThreadsResponseDtoItem[],
  favorites: ChatFavorites,
): readonly GetThreadsResponseDtoItem[] {
  return [
    ...chats.filter(({ id }) => favorites.isFavorite(id)),
    ...chats.filter(({ id }) => !favorites.isFavorite(id)),
  ];
}
