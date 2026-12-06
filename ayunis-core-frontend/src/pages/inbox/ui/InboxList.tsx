import { useTranslation } from 'react-i18next';
import { SidebarGroup, SidebarMenu } from '@ayunis/ui/components/sidebar';
import type { NotificationResponseDto } from '@ayunis/api-client/schemas';
import { InboxListItem } from './InboxListItem';

interface InboxListProps {
  notifications: NotificationResponseDto[];
  showRead: boolean;
}

export function InboxList({
  notifications,
  showRead,
}: Readonly<InboxListProps>) {
  const { t } = useTranslation('inbox');

  return (
    <SidebarGroup data-testid="inbox-list">
      {notifications.length === 0 && (
        <p className="px-2 text-sm text-muted-foreground">
          {t(showRead ? 'emptyState.title' : 'emptyState.unreadTitle')}
        </p>
      )}
      <SidebarMenu>
        {notifications.map((notification) => (
          <InboxListItem key={notification.id} notification={notification} />
        ))}
      </SidebarMenu>
    </SidebarGroup>
  );
}
