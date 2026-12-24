import { useTranslation } from 'react-i18next';
import { useWorkspaces, type Workspace } from '@/features/workspaces';
import type { BreadcrumbEntry } from '@/widgets/content-area-header/ui/ContentAreaHeader';
import type { Thread } from '@/pages/chat/model/openapi';

interface TrailLabels {
  readonly workspaces: string;
  readonly chats: string;
}

/** The Web breadcrumbs before a chat's title: its workspace or the chat list. */
export function webChatTrail(
  thread: Pick<Thread, 'workspaceId'>,
  workspaces: readonly Workspace[],
  labels: TrailLabels,
): BreadcrumbEntry[] {
  const workspace = thread.workspaceId
    ? workspaces.find(({ id }) => id === thread.workspaceId)
    : undefined;
  if (!workspace) return [{ label: labels.chats, href: '/chats' }];
  const workspacePath = `/workspaces/${workspace.id}`;
  return [
    { label: labels.workspaces, href: '/workspaces' },
    { label: workspace.name, href: workspacePath },
    { label: labels.chats, href: workspacePath, search: { tab: 'chats' } },
  ];
}

/** The chat's breadcrumbs, ending in its title. */
export function useChatBreadcrumbs(
  thread: Pick<Thread, 'workspaceId'>,
  title: string | undefined,
): BreadcrumbEntry[] {
  const { t } = useTranslation('chat');
  const { t: tWorkspace } = useTranslation('workspace');
  const { workspaces } = useWorkspaces();
  const trail = webChatTrail(thread, workspaces, {
    workspaces: tWorkspace('page.breadcrumb'),
    chats: t('chat.chats'),
  });
  return [...trail, { label: title || t('chat.untitled') }];
}
