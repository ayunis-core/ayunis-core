import { useTranslation } from 'react-i18next';
import { Check, Mail } from 'lucide-react';
import { SidebarMenuAction } from '@ayunis/ui/components/sidebar';
import {
  useMarkNotificationRead,
  useMarkNotificationUnread,
} from '@/features/notifications';
import { NotificationTypeIcon } from '@ayunis/chat/notifications';
import { formatRelativeDate } from '@/shared/lib/format-relative-date';
import { SubMenuLink } from '@/shared/ui/sub-menu';
import {
  NotificationType,
  type NotificationResponseDto,
} from '@ayunis/api-client/schemas';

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
}: Readonly<{ notification: NotificationResponseDto }>) {
  const { t, i18n } = useTranslation('inbox');
  const isUnread = notification.readAt === null;
  const source =
    notification.type === NotificationType.routine_error
      ? t('item.error')
      : notification.subheadline;
  const time = formatRelativeDate(notification.createdAt, i18n.language);

  return (
    <SubMenuLink
      testId="notification-item"
      data-unread={isUnread}
      data-type={notification.type}
      link={{
        to: '/inbox/$notificationId',
        params: { notificationId: notification.id },
        search: true,
      }}
      icon={<NotificationTypeIcon type={notification.type} />}
      title={notification.headline}
      description={source ? `${source} · ${time}` : time}
      unreadLabel={isUnread ? t('item.unread') : undefined}
      action={
        <ReadToggle notificationId={notification.id} isUnread={isUnread} />
      }
    />
  );
}
