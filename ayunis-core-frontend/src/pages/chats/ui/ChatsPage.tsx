import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { History } from '@/pages/chats/ui/history';
import AppLayout from '@/layouts/app-layout';
import ContentAreaLayout from '@/layouts/content-area-layout/ui/ContentAreaLayout';
import FullScreenMessageLayout from '@/layouts/full-screen-message-layout/ui/FullScreenMessageLayout';
import ContentAreaHeader from '@/widgets/content-area-header/ui/ContentAreaHeader';
import { CreateChatWorkspaceDialog } from '@/widgets/chat-workspace-menu';
import { threadRunLifecycle } from '@/features/thread-run';
import { useWorkspaces, type Workspace } from '@/features/workspaces';
import { HelpLink } from '@/shared/ui/help-link/HelpLink';
import { useChatsHistoryConfig } from '@/pages/chats/hooks/useChatsHistoryConfig';
import ChatsFilters from './ChatsFilters';
import ChatsWorkspaceFilter from './ChatsWorkspaceFilter';

interface ChatsPageProps {
  readonly sessionKey: string;
  readonly search?: string;
  readonly workspaceIds?: string[];
  readonly page: number;
}

export default function ChatsPage({
  sessionKey,
  search,
  workspaceIds,
  page,
}: ChatsPageProps) {
  const navigate = useNavigate();
  const [empty, setEmpty] = useState(false);
  const [workspaceFor, setWorkspaceFor] = useState<string>();
  const config = useChatsHistoryConfig({
    sessionKey,
    onCreateWorkspace: setWorkspaceFor,
  });
  const { workspaces, isLoading: workspacesLoading } = useWorkspaces();
  // A workspace deleted since it was selected is not in the menu, so it must
  // not keep filtering the list where it can no longer be unchecked.
  const activeWorkspaceIds = useMemo(
    () =>
      workspacesLoading
        ? (workspaceIds ?? [])
        : (workspaceIds ?? []).filter((id) =>
            workspaces.some((workspace) => workspace.id === id),
          ),
    [workspaceIds, workspaces, workspacesLoading],
  );
  const history = (
    <History
      config={config}
      lifecycle={threadRunLifecycle}
      search={search}
      workspaceIds={activeWorkspaceIds}
      pagination={{
        page,
        onPage: (next) =>
          void navigate({
            to: '/chats',
            search: { search, workspaceIds, page: next },
          }),
      }}
      onSelect={(threadId) =>
        void navigate({ to: '/chats/$threadId', params: { threadId } })
      }
      onEmptyChange={setEmpty}
    />
  );

  return (
    <AppLayout>
      <ChatsFrame
        empty={empty}
        toolbar={
          <ChatsToolbar
            search={search}
            workspaces={workspaces}
            selectedWorkspaceIds={activeWorkspaceIds}
          />
        }
      >
        {history}
      </ChatsFrame>
      {workspaceFor && (
        <CreateChatWorkspaceDialog
          threadId={workspaceFor}
          open
          onOpenChange={(open) => {
            if (!open) setWorkspaceFor(undefined);
          }}
        />
      )}
    </AppLayout>
  );
}

function ChatsToolbar({
  search,
  workspaces,
  selectedWorkspaceIds,
}: Readonly<{
  search?: string;
  workspaces: readonly Workspace[];
  selectedWorkspaceIds: readonly string[];
}>) {
  return (
    <div className="flex items-center gap-2" data-testid="chats-toolbar">
      <ChatsFilters search={search} />
      {workspaces.length > 0 && (
        <ChatsWorkspaceFilter
          workspaces={workspaces}
          selected={selectedWorkspaceIds}
        />
      )}
    </div>
  );
}

/** Without any chats the page is a full-screen message without the toolbar. */
function ChatsFrame({
  empty,
  toolbar,
  children,
}: Readonly<{ empty: boolean; toolbar: ReactNode; children: ReactNode }>) {
  const { t } = useTranslation('chats');
  if (empty) {
    return (
      <FullScreenMessageLayout
        header={
          <ContentAreaHeader
            breadcrumbs={[{ label: t('page.title') }]}
            action={<HelpLink path="chat/" />}
          />
        }
      >
        {children}
      </FullScreenMessageLayout>
    );
  }
  return (
    <ContentAreaLayout
      contentHeader={
        <ContentAreaHeader
          breadcrumbs={[{ label: t('page.title') }]}
          action={<HelpLink path="chat/" />}
        />
      }
      contentArea={
        <div className="space-y-4">
          {toolbar}
          {children}
        </div>
      }
    />
  );
}
