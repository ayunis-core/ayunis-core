import { useNavigate, useRouter } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { PanelRight, ShieldCheck } from 'lucide-react';
import type { ChatViewConfig } from '@ayunis/chat/surface';
import { ThreadActionsMenu } from '@ayunis/chat/pieces';
import { Badge } from '@ayunis/ui/components/badge';
import { Button } from '@ayunis/ui/components/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@ayunis/ui/components/tooltip';
import ContentAreaHeader from '@/widgets/content-area-header/ui/ContentAreaHeader';
import { useAssignThreadToWorkspace } from '@/widgets/chat-workspace-menu';
import {
  isFavorite,
  useFavorites,
  useToggleFavorite,
} from '@/features/favorites';
import { useWorkspaces } from '@/features/workspaces';
import { PinButton } from '@/shared/ui/pin-button';
import { useChatBreadcrumbs } from '@/pages/chat/hooks/useChatBreadcrumbs';
import type { Thread } from '@/pages/chat/model/openapi';
import { ChatOriginBadge } from './ChatOriginBadge';

export interface ChatArtifactPanelToggle {
  readonly open: boolean;
  readonly toggle: () => void;
}

interface ChatConversationHeaderProps {
  readonly sessionKey: string;
  readonly thread: Thread;
  readonly title?: string;
  readonly artifactPanel: ChatArtifactPanelToggle;
  readonly onCreateWorkspace: (threadId: string) => void;
}

/** The open chat's breadcrumbs and badges, its pin, actions and side panel toggle. */
export function ChatConversationHeader({
  sessionKey,
  thread,
  title,
  artifactPanel,
  onCreateWorkspace,
}: ChatConversationHeaderProps) {
  const breadcrumbs = useChatBreadcrumbs(thread, title);
  const menuConfig = useThreadMenuConfig(sessionKey, thread, onCreateWorkspace);
  return (
    <ContentAreaHeader
      breadcrumbs={breadcrumbs}
      badge={
        <>
          {thread.isAnonymous && <AnonymousBadge />}
          <ChatOriginBadge origin={thread.origin} />
        </>
      }
      action={
        <div className="flex items-center gap-1">
          <ChatPinButton threadId={thread.id} />
          <ThreadActionsMenu
            config={menuConfig}
            thread={thread}
            title={title}
          />
          <ArtifactPanelButton {...artifactPanel} />
        </div>
      }
    />
  );
}

/** What the package's thread actions menu reads: Move to workspace and the deletion's way out. */
function useThreadMenuConfig(
  sessionKey: string,
  thread: Pick<Thread, 'id' | 'workspaceId'>,
  onCreateWorkspace: (threadId: string) => void,
): ChatViewConfig {
  const navigate = useNavigate();
  const router = useRouter();
  const { workspaces } = useWorkspaces();
  const { mutate: assignToWorkspace } = useAssignThreadToWorkspace();
  const moveThread = (threadId: string, workspaceId: string | null) =>
    assignToWorkspace({ threadId, workspaceId });
  return {
    sessionKey,
    layout: 'page',
    workspaces: {
      items: workspaces,
      selected: thread.workspaceId ?? null,
      select: (workspaceId) => moveThread(thread.id, workspaceId),
      moveThread,
      create: (threadId = thread.id) => onCreateWorkspace(threadId),
    },
    events: {
      onNewChat: () => void navigate({ to: '/chat' }),
      onThreadDeleted: () => {
        void router.invalidate();
        void navigate({ to: '/chat' });
      },
    },
  };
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

function AnonymousBadge() {
  const { t } = useTranslation('chat');
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant="secondary">
          <ShieldCheck className="h-3 w-3" />
          {t('chat.anonymousMode')}
        </Badge>
      </TooltipTrigger>
      <TooltipContent>{t('chat.anonymousModeTooltip')}</TooltipContent>
    </Tooltip>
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
