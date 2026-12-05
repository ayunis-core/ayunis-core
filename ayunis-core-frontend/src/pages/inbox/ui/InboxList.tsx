import { useTranslation } from 'react-i18next';
import { cn } from '@ayunis/ui/lib/cn';
import { SidebarMenu } from '@ayunis/ui/components/sidebar';
import type { NotificationResponseDto } from '@ayunis/api-client/schemas';
import { NOTIFICATIONS_PER_PAGE } from '@/pages/inbox/model/constants';
import { InboxListItem } from './InboxListItem';
import { InboxListPager } from './InboxListPager';

interface InboxListProps {
  notifications: NotificationResponseDto[];
  page: number;
  total: number;
  showRead: boolean;
  selectedId?: string;
  className?: string;
}

export function InboxList({
  notifications,
  page,
  total,
  showRead,
  selectedId,
  className,
}: Readonly<InboxListProps>) {
  const { t } = useTranslation('inbox');

  return (
    <div className={cn('flex min-h-0 flex-1 flex-col', className)}>
      <div
        className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-2 pb-2"
        data-testid="inbox-list"
      >
        {notifications.length === 0 && (
          <p className="px-2 py-3 text-sm text-muted-foreground">
            {t(showRead ? 'emptyState.title' : 'emptyState.unreadTitle')}
          </p>
        )}
        <SidebarMenu>
          {notifications.map((notification) => (
            <InboxListItem
              key={notification.id}
              notification={notification}
              isSelected={notification.id === selectedId}
            />
          ))}
        </SidebarMenu>
      </div>
      <InboxListPager
        page={page}
        totalPages={Math.ceil(total / NOTIFICATIONS_PER_PAGE)}
      />
    </div>
  );
}
