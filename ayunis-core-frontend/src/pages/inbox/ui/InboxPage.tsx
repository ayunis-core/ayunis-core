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
import { InboxEmpty } from './InboxEmpty';
import { InboxList } from './InboxList';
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
  const header = (
    <InboxHeader type={type} showRead={showRead} notifications={listed} />
  );
  const isEmpty =
    !selectedId && !isLoading && notifications.length === 0 && page === 1;

  // The list is the inbox's sub-menu next to the rail; the content area
  // shows the open notification, the selection hint or the empty inbox.
  return (
    <AppLayout
      secondaryNav={
        <InboxSubMenu header={header}>
          <InboxList
            notifications={listed}
            showRead={showRead}
            page={page}
            total={total}
            selectedId={selectedId}
          />
        </InboxSubMenu>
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

function InboxSubMenu({
  header,
  children,
}: Readonly<{ header: ReactNode; children: ReactNode }>) {
  const { t } = useTranslation('inbox');
  return (
    <nav aria-label={t('page.title')} className="flex min-h-0 flex-1 flex-col">
      {header}
      {children}
    </nav>
  );
}

interface InboxHeaderProps {
  type?: NotificationType;
  showRead: boolean;
  notifications: NotificationResponseDto[];
}

function InboxHeader({
  type,
  showRead,
  notifications,
}: Readonly<InboxHeaderProps>) {
  const { t } = useTranslation('inbox');
  const { unreadCount } = useUnreadNotificationCount();
  const markAllRead = useMarkAllNotificationsRead();
  const hasUnread =
    unreadCount > 0 ||
    notifications.some((notification) => notification.readAt === null);

  return (
    <div className="flex flex-col gap-2 px-4 pt-4 pb-2">
      <div className="flex items-center gap-1">
        <h2 className="text-xs font-medium text-sidebar-foreground/70">
          {t('page.title')}
        </h2>
        <InboxReadFilter showRead={showRead} />
      </div>
      {type && <InboxTypeFilter type={type} />}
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
    </div>
  );
}
