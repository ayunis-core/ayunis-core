export * as History from '#/parts/history/ui/history.ts';
export type { HistoryRootProps } from '#/parts/history/ui/history-root.tsx';
export type { ListProps as HistoryListProps } from '#/parts/history/ui/history-parts.tsx';
export type {
  ItemProps as HistoryItemProps,
  PaginationProps as HistoryPaginationProps,
} from '#/parts/history/ui/history-parts.tsx';
export {
  useHistoryItem,
  useHistoryState,
  type HistoryItemState,
  type HistoryState,
} from '#/parts/history/model/history-scope.ts';
