import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { PaginationControls } from '@ayunis/ui/blocks/pagination';
import { cn } from '@ayunis/ui/lib/cn';
import type { NotificationResponseDto } from '@ayunis/api-client/schemas';
import { usePaginationLabels } from '@/shared/hooks/usePaginationLabels';
import { NOTIFICATIONS_PER_PAGE } from '@/pages/inbox/model/constants';
import { InboxListItem } from './InboxListItem';

interface InboxListProps {
  notifications: NotificationResponseDto[];
  page: number;
  total: number | undefined;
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
  const paginationLabels = usePaginationLabels();
  const { t } = useTranslation('inbox');
  const totalPages =
    total === undefined
      ? 0
      : Math.max(1, Math.ceil(total / NOTIFICATIONS_PER_PAGE));

  return (
    <aside
      aria-label={t('page.title')}
      className={cn(
        'flex w-full shrink-0 flex-col md:w-80 md:border-r lg:w-96',
        className,
      )}
    >
      <div
        className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-2 pb-2"
        data-testid="inbox-list"
      >
        {notifications.length === 0 && (
          <p className="px-2 py-3 text-sm text-muted-foreground">
            {t(showRead ? 'emptyState.title' : 'emptyState.unreadTitle')}
          </p>
        )}
        {notifications.map((notification) => (
          <InboxListItem
            key={notification.id}
            notification={notification}
            isSelected={notification.id === selectedId}
          />
        ))}
      </div>
      <PaginationControls
        compact
        className="border-t px-2 py-1.5"
        testId="inbox-pager"
        currentPage={page}
        totalPages={totalPages}
        labels={paginationLabels}
        renderLink={(page, children) => (
          <Link to="." search={(previous) => ({ ...previous, page })}>
            {children}
          </Link>
        )}
      />
    </aside>
  );
}
