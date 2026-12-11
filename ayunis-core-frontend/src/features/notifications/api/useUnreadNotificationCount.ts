import {
  getNotificationsControllerCountUnreadQueryKey,
  useNotificationsControllerCountUnread,
} from '@/shared/api/endpoints';
import type { UnreadNotificationTypeCountResponseDto } from '@/shared/api/schemas';

/** Routines post notifications in the background, so the count is polled. */
const UNREAD_COUNT_REFETCH_INTERVAL_MS = 60_000;

const NO_UNREAD_BY_TYPE: UnreadNotificationTypeCountResponseDto[] = [];

export function useUnreadNotificationCount() {
  const { data } = useNotificationsControllerCountUnread({
    query: {
      queryKey: getNotificationsControllerCountUnreadQueryKey(),
      refetchInterval: UNREAD_COUNT_REFETCH_INTERVAL_MS,
    },
  });
  return {
    unreadCount: data?.count ?? 0,
    unreadByType: data?.byType ?? NO_UNREAD_BY_TYPE,
  };
}
