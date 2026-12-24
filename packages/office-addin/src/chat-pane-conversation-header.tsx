import { useTranslation } from 'react-i18next';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
} from '@ayunis/ui/components/breadcrumb';
import { Button } from '@ayunis/ui/components/button';
import { Thread, ThreadMenu } from '@ayunis/chat/ui';

/** The open chat's title, New chat and the chat's Rename and Delete. */
export function ConversationHeader({
  title,
  onNewChat,
  onThreadDeleted,
}: Readonly<{
  title?: string;
  onNewChat: () => void;
  onThreadDeleted: (threadId: string) => void;
}>) {
  const { t } = useTranslation('chat');
  return (
    <header className="flex min-h-9 w-full items-center justify-between gap-2">
      <div className="flex min-w-0 flex-1 items-center gap-2 lg:pl-2">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbPage>{title || t('chat.untitled')}</BreadcrumbPage>
              <Thread.AnonymousBadge />
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <div className="content-area-header-actions flex min-w-0 shrink-0 items-center gap-1 empty:hidden">
        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="sm"
            data-testid="chat-header-new-chat"
            onClick={onNewChat}
          >
            {t('newChat.newChat')}
          </Button>
          <ThreadMenu.Root onThreadDeleted={onThreadDeleted}>
            <ThreadMenu.Rename />
            <ThreadMenu.Delete />
          </ThreadMenu.Root>
        </div>
      </div>
    </header>
  );
}
