import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NewChat } from '@ayunis/chat/ui';
import AppLayout from '@/layouts/app-layout';
import ContentAreaHeader from '@/widgets/content-area-header/ui/ContentAreaHeader';
import { CreateWorkspaceDialog } from '@/widgets/create-workspace-dialog';
import { useWebChatCreated } from '@/features/chat-initiation';
import { HelpLink } from '@/shared/ui/help-link/HelpLink';
import { useFileFromUrl } from '@/shared/hooks/useFileFromUrl';
import { useNewChatOnboarding } from '@/pages/new-chat/hooks/useNewChatOnboarding';
import { useNewChatSelection } from '@/pages/new-chat/model/useNewChatSelection';
import { AdventCalendarCard } from './AdventCalendarCard';
import { NewChatStage } from './NewChatStage';

interface NewChatPageProps {
  /** A new chat of another user or organization starts over. */
  readonly sessionKey: string;
  /** Greets a new user in the welcome. */
  readonly userName: string;
  /** A model id or `mode:<mode>` from the link that opened the page. */
  readonly initialModel?: string;
  readonly initialPrompt?: string;
  readonly initialAttachmentUrl?: string;
  /** Preselects a workspace, e.g. when arriving from a workspace page. */
  readonly initialWorkspaceId?: string;
}

export default function NewChatPage({
  sessionKey,
  userName,
  initialModel,
  initialPrompt,
  initialAttachmentUrl,
  initialWorkspaceId,
}: NewChatPageProps) {
  const { t } = useTranslation('chat');
  const [isCreatingWorkspace, setIsCreatingWorkspace] = useState(false);
  const [files, setFiles] = useState<File[]>();
  useFileFromUrl(initialAttachmentUrl, (file) => setFiles([file]));
  const selection = useNewChatSelection(initialWorkspaceId);
  const onboarding = useNewChatOnboarding(userName);
  const onThreadCreated = useWebChatCreated();

  return (
    <AppLayout>
      <div className="absolute inset-0 isolate flex flex-col overflow-hidden">
        <div className="sticky top-0 z-10 mb-1.5 w-full shrink-0 bg-background px-3 pt-2">
          <ContentAreaHeader
            breadcrumbs={[{ label: t('newChat.newChat') }]}
            action={
              <>
                <AdventCalendarCard />
                <HelpLink path="" />
              </>
            }
          />
        </div>
        <NewChat.Root
          key={sessionKey}
          layout="page"
          onThreadCreated={onThreadCreated}
        >
          <NewChatStage
            selection={selection}
            onboarding={onboarding}
            prefill={{ model: initialModel, message: initialPrompt, files }}
            onCreateWorkspace={() => setIsCreatingWorkspace(true)}
          />
        </NewChat.Root>
      </div>
      {isCreatingWorkspace && (
        <CreateWorkspaceDialog
          open={isCreatingWorkspace}
          onOpenChange={setIsCreatingWorkspace}
          onCreated={(workspace) => selection.selectWorkspace(workspace.id)}
        />
      )}
    </AppLayout>
  );
}
