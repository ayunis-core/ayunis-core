import { useEffect, useRef } from 'react';
import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import {
  Brain,
  CalendarClock,
  FolderOpen,
  MessagesSquare,
  Plug,
  Sparkles,
  Users,
} from 'lucide-react';
import { Badge } from '@ayunis/ui/components/badge';
import { Button } from '@ayunis/ui/components/button';
import { Markdown } from '@/widgets/markdown';
import { ChatStarter } from '@/widgets/chat-starter';
import { NotificationTypeIcon } from '@ayunis/chat/notifications';
import {
  NotificationMedia,
  useMarkNotificationRead,
} from '@/features/notifications';
import {
  canOpenTeamSettings,
  useAuthorization,
  useMyPermissions,
} from '@/features/permissions';
import {
  NotificationType,
  type NotificationResponseDto,
} from '@ayunis/api-client/schemas';
import config from '@/shared/config';
import { trackNotificationOpened } from '@/shared/lib/openpanel-opens';
import { useNotification } from '@/pages/notification/api/useNotification';

interface NotificationProps {
  notification: NotificationResponseDto;
}

interface NotificationPageProps extends NotificationProps {
  selectedModelId?: string;
}

export default function NotificationPage(
  props: Readonly<NotificationPageProps>,
) {
  const { t } = useTranslation('inbox');
  const notification =
    useNotification(props.notification.id).notification ?? props.notification;
  const { mutate: markRead } = useMarkNotificationRead();
  const isUnread = notification.readAt === null;
  const openedId = useRef<string | null>(null);

  // Opening a notification reads it, once: marking the open one unread again
  // must not read it right away.
  useEffect(() => {
    if (openedId.current === notification.id) return;
    openedId.current = notification.id;
    trackNotificationOpened(notification);
    if (isUnread) markRead(notification.id);
  }, [isUnread, markRead, notification]);

  return (
    <article
      className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-2"
      data-testid="notification-detail"
      data-type={notification.type}
    >
      <NotificationHeading notification={notification} />
      <NotificationMedia
        media={notification.media}
        imageSrc={`${config.api.baseUrl}/notifications/${notification.id}/image`}
        title={notification.headline}
        testIdPrefix="notification-detail"
      />
      <Markdown renderImages={false} className="text-sm">
        {notification.body}
      </Markdown>
      <NotificationActions notification={notification} />
      <div data-testid="notification-chat-starter">
        <ChatStarter
          origin={{ kind: 'notification', notificationId: notification.id }}
          placeholder={t('detail.chatPlaceholder')}
          selectedModelId={props.selectedModelId}
        />
      </div>
    </article>
  );
}

function NotificationHeading({ notification }: Readonly<NotificationProps>) {
  const { t } = useTranslation('inbox');
  return (
    <header className="flex gap-3">
      <NotificationTypeIcon type={notification.type} className="mt-1 size-5" />
      <div className="flex flex-col gap-1">
        <h1
          className="flex flex-wrap items-center gap-2 text-xl font-semibold"
          data-testid="notification-detail-headline"
        >
          {notification.headline}
          {notification.type === NotificationType.routine_error && (
            <Badge variant="outline">{t('item.error')}</Badge>
          )}
        </h1>
        {notification.subheadline && (
          <p
            className="text-muted-foreground"
            data-testid="notification-detail-subheadline"
          >
            {notification.subheadline}
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          {new Date(notification.createdAt).toLocaleString(undefined, {
            dateStyle: 'full',
            timeStyle: 'short',
          })}
        </p>
      </div>
    </header>
  );
}

// `empty:hidden` drops the row when the notification links to nothing.
function NotificationActions({ notification }: Readonly<NotificationProps>) {
  return (
    <div className="flex flex-wrap gap-2 empty:hidden">
      <RoutineActions notification={notification} />
      <WorkspaceAction notification={notification} />
      <SkillAction notification={notification} />
      <TeamAction notification={notification} />
      <IntegrationsAction notification={notification} />
      <KnowledgeBaseAction notification={notification} />
    </div>
  );
}

function RoutineActions({ notification }: Readonly<NotificationProps>) {
  const { t } = useTranslation('inbox');
  const { can } = useMyPermissions();
  const canOpenRoutine = !!notification.routineId && can('manage_routines');
  return (
    <>
      {notification.routineThreadId && (
        <Button
          asChild
          variant="outline"
          data-testid="notification-open-routine-chat"
        >
          <Link
            to="/chats/$threadId"
            params={{ threadId: notification.routineThreadId }}
          >
            <MessagesSquare />
            {t('detail.openRoutineExecution')}
          </Link>
        </Button>
      )}
      {notification.routineId && canOpenRoutine && (
        <Button
          asChild
          variant="outline"
          data-testid="notification-open-routine"
        >
          <Link
            to="/routines/$routineId"
            params={{ routineId: notification.routineId }}
          >
            <CalendarClock />
            {t('detail.openRoutine')}
          </Link>
        </Button>
      )}
    </>
  );
}

function WorkspaceAction({ notification }: Readonly<NotificationProps>) {
  const { t } = useTranslation('inbox');
  if (!notification.workspaceId) return null;
  return (
    <Button asChild variant="outline" data-testid="notification-open-workspace">
      <Link
        to="/workspaces/$workspaceId"
        params={{ workspaceId: notification.workspaceId }}
      >
        <FolderOpen />
        {t('detail.openWorkspace')}
      </Link>
    </Button>
  );
}

function SkillAction({ notification }: Readonly<NotificationProps>) {
  const { t } = useTranslation('inbox');
  if (!notification.skillId) return null;
  return (
    <Button asChild variant="outline" data-testid="notification-open-skill">
      <Link to="/skills/$id" params={{ id: notification.skillId }}>
        <Sparkles />
        {t('detail.openSkill')}
      </Link>
    </Button>
  );
}

function KnowledgeBaseAction({ notification }: Readonly<NotificationProps>) {
  const { t } = useTranslation('inbox');
  if (!notification.knowledgeBaseId) return null;
  return (
    <Button
      asChild
      variant="outline"
      data-testid="notification-open-knowledge-base"
    >
      <Link
        to="/knowledge-bases/$id"
        params={{ id: notification.knowledgeBaseId }}
      >
        <Brain />
        {t('detail.openKnowledgeBase')}
      </Link>
    </Button>
  );
}

// Only for those the admin settings would let in; everyone else would be
// redirected away from the team page.
function TeamAction({ notification }: Readonly<NotificationProps>) {
  const { t } = useTranslation('inbox');
  const authorization = useAuthorization();
  const { teamId } = notification;
  if (!teamId || !canOpenTeamSettings(authorization, teamId)) return null;
  return (
    <Button asChild variant="outline" data-testid="notification-open-team">
      <Link to="/admin-settings/teams/$id" params={{ id: teamId }}>
        <Users />
        {t('detail.openTeam')}
      </Link>
    </Button>
  );
}

function IntegrationsAction({ notification }: Readonly<NotificationProps>) {
  const { t } = useTranslation('inbox');
  if (!notification.mcpIntegrationId) return null;
  return (
    <Button
      asChild
      variant="outline"
      data-testid="notification-open-integrations"
    >
      <Link to="/settings/integrations">
        <Plug />
        {t('detail.openIntegrations')}
      </Link>
    </Button>
  );
}
