import { Loader2, Search } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams, useNavigate } from '@tanstack/react-router';

import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@ayunis/ui/components/sidebar';
import { useDeleteThread } from '@/features/thread-run';
import { useFavorites } from '@/features/favorites';
import { Button } from '@ayunis/ui/components/button';
import { useHistory } from '@ayunis/chat/engine';
import { ThreadType } from '@ayunis/api-client/schemas';
import { useTranslation } from 'react-i18next';
import { useConfirmation } from '@/widgets/confirmation-modal';
import { RenameThreadDialog } from '@/widgets/rename-thread-dialog';
import { TOUR_TARGET, findAssignTourThread } from '@/widgets/onboarding';
import { useShowRoutineThreads } from '@/widgets/app-sidebar/hooks/useShowRoutineThreads';
import { useRunningThreadIds } from '@/widgets/app-sidebar/hooks/useRunningThreadIds';
import { ChatSidebarItem } from './ChatSidebarItem';
import { RoutineThreadsFilter } from './RoutineThreadsFilter';
import { SidebarCollapsibleGroup } from './SidebarCollapsibleGroup';

function ChatsSearchLink() {
  return (
    <Link to="/chats" className="text-muted-foreground">
      <Search className="size-4" />
    </Link>
  );
}

function LoadingChats() {
  const { t } = useTranslation('common');
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton className="text-sidebar-foreground/70">
          <Loader2 className="size-4 animate-spin" />
          <span>{t('sidebar.loadingChats')}</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

function EmptyChats() {
  const { t } = useTranslation('common');
  return (
    <div className="rounded-lg border-2 border-dashed border-muted-foreground/25 p-6">
      <div className="text-center space-y-2">
        <div className="text-sm text-foreground">
          {t('sidebar.emptyChatsTitle')}
        </div>
        <div className="text-xs text-muted-foreground">
          {t('sidebar.emptyChatsDescription')}
        </div>
        <Button asChild className="mt-2">
          <Link to="/chat">{t('sidebar.newChat')}</Link>
        </Button>
      </div>
    </div>
  );
}

export function ChatsSidebarGroup() {
  const { t } = useTranslation('common');
  const [showRoutineThreads, setShowRoutineThreads] = useShowRoutineThreads();
  const recent = useHistory({
    filters: showRoutineThreads ? undefined : { type: ThreadType.chat },
  });
  // A failed load shows as no chats.
  const threads = recent.chats ?? [];
  const isLoading = !recent.chats && !recent.failed;
  const hasMore = recent.pageCount > 1;
  const { confirm } = useConfirmation();
  const { deleteChat } = useDeleteThread({});
  const params = useParams({ strict: false });
  const navigate = useNavigate();
  const runningThreadIds = useRunningThreadIds();

  const { favorites, isLoading: areFavoritesLoading } = useFavorites();
  const isPending = isLoading || areFavoritesLoading;
  const pinnedThreadIds = new Set(
    favorites
      .filter((item) => item.referenceType === 'thread')
      .map((item) => item.referenceId),
  );
  const otherThreads = threads.filter(
    (thread) => !pinnedThreadIds.has(thread.id),
  );
  const assignTourThreadId = findAssignTourThread(threads, favorites)?.id;

  const [threadToRename, setThreadToRename] = useState<{
    id: string;
    title: string | null;
  } | null>(null);

  const handleDeleteClick = (threadId: string) => {
    confirm({
      title: t('sidebar.deleteChatTitle'),
      description: t('sidebar.deleteChatDescription'),
      confirmText: t('sidebar.deleteChatConfirm'),
      cancelText: t('sidebar.deleteChatCancel'),
      variant: 'destructive',
      onConfirm: () => {
        const isCurrentChat = params.threadId === threadId;
        deleteChat(threadId);
        if (isCurrentChat) {
          void navigate({ to: '/chat' });
        }
      },
    });
  };

  return (
    <>
      <SidebarCollapsibleGroup
        label={t('sidebar.chats')}
        storageKey="sidebar_chats_open"
        action={
          <div className="flex items-center gap-2">
            <RoutineThreadsFilter
              showRoutineThreads={showRoutineThreads}
              onShowRoutineThreadsChange={setShowRoutineThreads}
            />
            <ChatsSearchLink />
          </div>
        }
        testId="sidebar-chats"
      >
        {isPending ? <LoadingChats /> : null}
        {!isPending && threads.length === 0 ? <EmptyChats /> : null}
        {!isPending && threads.length > 0 ? (
          <SidebarMenu>
            {otherThreads.map((thread) => (
              <ChatSidebarItem
                key={thread.id}
                thread={thread}
                isPinned={pinnedThreadIds.has(thread.id)}
                isRunning={runningThreadIds.has(thread.id)}
                onRename={(threadId, title) =>
                  setThreadToRename({ id: threadId, title })
                }
                onDelete={handleDeleteClick}
                tourTarget={
                  thread.id === assignTourThreadId
                    ? TOUR_TARGET.assignChatToWorkspace
                    : undefined
                }
              />
            ))}
            {hasMore && (
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <Link to="/chats" className="text-muted-foreground">
                    <span>{t('sidebar.showMore')}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )}
          </SidebarMenu>
        ) : null}
      </SidebarCollapsibleGroup>

      {threadToRename && (
        <RenameThreadDialog
          open
          onOpenChange={(open) => {
            if (!open) setThreadToRename(null);
          }}
          threadId={threadToRename.id}
          currentTitle={threadToRename.title}
        />
      )}
    </>
  );
}
