import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Check, Mail } from 'lucide-react';
import {
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@ayunis/ui/components/sidebar';
import {
  useMarkNotificationRead,
  useMarkNotificationUnread,
} from '@/features/notifications';
import { NotificationTypeIcon } from '@ayunis/chat/notifications';
import { formatRelativeDate } from '@/shared/lib/format-relative-date';
import {
  NotificationType,
  type NotificationResponseDto,
} from '@ayunis/api-client/schemas';

interface InboxListItemProps {
  notification: NotificationResponseDto;
  isSelected: boolean;
}

function ReadToggle({
  notificationId,
  isUnread,
}: Readonly<{ notificationId: string; isUnread: boolean }>) {
  const { t } = useTranslation('inbox');
  const markRead = useMarkNotificationRead();
  const markUnread = useMarkNotificationUnread();
  const label = isUnread ? t('item.markRead') : t('item.markUnread');

  return (
    <SidebarMenuAction
      showOnHover
      title={label}
      aria-label={label}
      disabled={markRead.isPending || markUnread.isPending}
      onClick={() =>
        isUnread
          ? markRead.mutate(notificationId)
          : markUnread.mutate(notificationId)
      }
      data-testid={
        isUnread ? 'notification-mark-read' : 'notification-mark-unread'
      }
    >
      {isUnread ? <Check /> : <Mail />}
    </SidebarMenuAction>
  );
}

export function InboxListItem({
  notification,
  isSelected,
}: Readonly<InboxListItemProps>) {
  const { t, i18n } = useTranslation('inbox');
  const isUnread = notification.readAt === null;
  const source =
    notification.type === NotificationType.routine_error
      ? t('item.error')
      : notification.subheadline;

  return (
    <SidebarMenuItem
      data-testid="notification-item"
      data-unread={isUnread}
      data-type={notification.type}
      data-selected={isSelected}
    >
      <SidebarMenuButton asChild size="lg" isActive={isSelected}>
        <Link
          to="/inbox/$notificationId"
          params={{ notificationId: notification.id }}
          search={true}
        >
          <NotificationTypeIcon type={notification.type} />
          <div className="grid min-w-0 flex-1 leading-tight">
            <span
              className="truncate font-medium"
              data-testid="notification-item-headline"
            >
              {notification.headline}
            </span>
            <span className="flex min-w-0 gap-1 text-xs text-muted-foreground">
              {source && (
                <>
                  <span
                    className="truncate"
                    data-testid="notification-item-subheadline"
                  >
                    {source}
                  </span>
                  <span aria-hidden>·</span>
                </>
              )}
              <time className="shrink-0" dateTime={notification.createdAt}>
                {formatRelativeDate(notification.createdAt, i18n.language)}
              </time>
            </span>
          </div>
          {isUnread && (
            <span
              className="size-2 shrink-0 rounded-full bg-brand"
              data-testid="notification-unread-dot"
              aria-label={t('item.unread')}
            />
          )}
        </Link>
      </SidebarMenuButton>
      <ReadToggle notificationId={notification.id} isUnread={isUnread} />
    </SidebarMenuItem>
  );
}
