import { useNavigate, useRouter } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { PanelRight } from 'lucide-react';
import { Thread, ThreadMenu, useThreadMenu } from '@ayunis/chat/ui';
import { Button } from '@ayunis/ui/components/button';
import ContentAreaHeader from '@/widgets/content-area-header/ui/ContentAreaHeader';
import { ChatWorkspaceSubmenu } from '@/widgets/chat-workspace-menu';
import {
  isFavorite,
  useFavorites,
  useToggleFavorite,
} from '@/features/favorites';
import { PinButton } from '@/shared/ui/pin-button';
import { useChatBreadcrumbs } from '@/pages/chat/hooks/useChatBreadcrumbs';
import type { Thread as ChatThread } from '@/pages/chat/model/openapi';
import { ChatOriginBadge } from './ChatOriginBadge';

export interface ChatArtifactPanelToggle {
  readonly open: boolean;
  readonly toggle: () => void;
}

interface ChatConversationHeaderProps {
  readonly thread: ChatThread;
  readonly title?: string;
  readonly artifactPanel: ChatArtifactPanelToggle;
  readonly onCreateWorkspace: (threadId: string) => void;
}

/** The open chat's breadcrumbs and badges, its pin, actions and side panel toggle. */
export function ChatConversationHeader({
  thread,
  title,
  artifactPanel,
  onCreateWorkspace,
}: ChatConversationHeaderProps) {
  const breadcrumbs = useChatBreadcrumbs(thread, title);
  return (
    <ContentAreaHeader
      breadcrumbs={breadcrumbs}
      badge={
        <>
          <Thread.AnonymousBadge />
          <ChatOriginBadge origin={thread.origin} />
        </>
      }
      action={
        <div className="flex items-center gap-1">
          <ChatPinButton threadId={thread.id} />
          <ChatThreadMenu
            workspaceId={thread.workspaceId}
            onCreateWorkspace={onCreateWorkspace}
          />
          <ArtifactPanelButton {...artifactPanel} />
        </div>
      }
    />
  );
}

/** Rename, Move to workspace and Delete; a deleted chat leaves for a new one. */
function ChatThreadMenu({
  workspaceId,
  onCreateWorkspace,
}: Readonly<{
  workspaceId?: string | null;
  onCreateWorkspace: (threadId: string) => void;
}>) {
  const navigate = useNavigate();
  const router = useRouter();
  return (
    <ThreadMenu.Root
      onThreadDeleted={() => {
        void router.invalidate();
        void navigate({ to: '/chat' });
      }}
    >
      <ThreadMenu.Rename />
      <MoveToWorkspace
        workspaceId={workspaceId}
        onCreateWorkspace={onCreateWorkspace}
      />
      <ThreadMenu.Delete />
    </ThreadMenu.Root>
  );
}

function MoveToWorkspace({
  workspaceId,
  onCreateWorkspace,
}: Readonly<{
  workspaceId?: string | null;
  onCreateWorkspace: (threadId: string) => void;
}>) {
  const { threadId, openDialog } = useThreadMenu();
  return (
    <ChatWorkspaceSubmenu
      threadId={threadId}
      workspaceId={workspaceId}
      onCreateNew={() => openDialog(() => onCreateWorkspace(threadId))}
    />
  );
}

function ChatPinButton({ threadId }: Readonly<{ threadId: string }>) {
  const { t } = useTranslation('common');
  const { favorites } = useFavorites();
  const { toggle } = useToggleFavorite();
  return (
    <PinButton
      isPinned={isFavorite(favorites, threadId, 'thread')}
      pinLabel={t('sidebar.pinChat')}
      unpinLabel={t('sidebar.unpinChat')}
      onToggle={() => toggle('thread', threadId)}
    />
  );
}

function ArtifactPanelButton({ open, toggle }: ChatArtifactPanelToggle) {
  const { t } = useTranslation('chat');
  return (
    <Button
      variant={open ? 'secondary' : 'ghost'}
      size="icon"
      data-testid="chat-side-panel-toggle"
      onClick={toggle}
      aria-label={t('chat.sidePanel.open')}
      aria-pressed={open}
    >
      <PanelRight className="h-5 w-5 text-primary" />
    </Button>
  );
}
