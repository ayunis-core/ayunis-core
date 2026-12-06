import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCheck } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import type {
  NotificationResponseDto,
  NotificationType,
} from '@ayunis/api-client/schemas';
import AppLayout from '@/layouts/app-layout';
import ContentAreaHeader from '@/widgets/content-area-header/ui/ContentAreaHeader';
import { useUnreadNotificationCount } from '@/features/notifications';
import { useNotifications } from '@/pages/inbox/api/useNotifications';
import { useMarkAllNotificationsRead } from '@/pages/inbox/api/useMarkAllNotificationsRead';
import { useOpenNotification } from '@/pages/inbox/api/useOpenNotification';
import { withOpenNotification } from '@/pages/inbox/lib/with-open-notification';
import { NOTIFICATIONS_PER_PAGE } from '@/pages/inbox/model/constants';
import { SubMenu } from '@/shared/ui/sub-menu';
import { InboxEmpty } from './InboxEmpty';
import { InboxList } from './InboxList';
import { InboxListPager } from './InboxListPager';
import { InboxReadFilter } from './InboxReadFilter';
import { InboxTypeFilter } from './InboxTypeFilter';

interface InboxPageProps {
  page: number;
  type?: NotificationType;
  showRead: boolean;
  /** The notification open next to the list; its page is `children`. */
  selectedId?: string;
  children: ReactNode;
}

export default function InboxPage({
  page,
  type,
  showRead,
  selectedId,
  children,
}: Readonly<InboxPageProps>) {
  const { t } = useTranslation('inbox');
  const { notifications, total, isLoading } = useNotifications(
    page,
    type,
    showRead,
  );
  const openNotification = useOpenNotification(selectedId);
  const listed = withOpenNotification(notifications, openNotification, {
    type,
    unreadFirst: showRead,
  });
  const isEmpty =
    !selectedId && !isLoading && notifications.length === 0 && page === 1;

  // The list is the inbox's sub-menu next to the rail; the content area
  // shows the open notification, the selection hint or the empty inbox.
  return (
    <AppLayout
      secondaryNav={
        <SubMenu
          title={t('page.title')}
          action={<InboxReadFilter showRead={showRead} />}
          controls={
            <>
              {type && <InboxTypeFilter type={type} />}
              <MarkAllReadButton notifications={listed} />
            </>
          }
          footer={
            total > NOTIFICATIONS_PER_PAGE && (
              <InboxListPager
                page={page}
                totalPages={Math.ceil(total / NOTIFICATIONS_PER_PAGE)}
              />
            )
          }
        >
          <InboxList notifications={listed} showRead={showRead} />
        </SubMenu>
      }
    >
      <div className="absolute inset-0 flex flex-col">
        <div className="content-area-page-header">
          <ContentAreaHeader breadcrumbs={[{ label: t('page.title') }]} />
        </div>
        <section
          key={selectedId}
          className="min-h-0 min-w-0 flex-1 overflow-y-auto px-3 pb-4 sm:px-6"
          data-testid="inbox-detail-pane"
        >
          {isEmpty ? <InboxEmpty showRead={showRead} /> : children}
        </section>
      </div>
    </AppLayout>
  );
}

function MarkAllReadButton({
  notifications,
}: Readonly<{ notifications: NotificationResponseDto[] }>) {
  const { t } = useTranslation('inbox');
  const { unreadCount } = useUnreadNotificationCount();
  const markAllRead = useMarkAllNotificationsRead();
  const hasUnread =
    unreadCount > 0 ||
    notifications.some((notification) => notification.readAt === null);

  return (
    <Button
      variant="outline"
      size="sm"
      data-testid="inbox-mark-all-read"
      disabled={!hasUnread || markAllRead.isPending}
      onClick={() => markAllRead.mutate()}
    >
      <CheckCheck />
      {t('page.markAllRead')}
    </Button>
  );
}
