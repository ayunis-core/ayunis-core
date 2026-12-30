import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import {
  findThreadModel,
  useComposerModels,
  type ConversationThreadState,
} from '@ayunis/chat/engine';
import { Notices } from '@ayunis/chat/ui';
import {
  WebComposer,
  useWebIntegrations,
  useWebKnowledgeBases,
} from '@/widgets/chat-input';
import { useKnowledgeBaseAttachment } from '@/pages/chat/api/useKnowledgeBaseAttachment';
import { useMcpIntegrationAttachment } from '@/pages/chat/api/useMcpIntegrationAttachment';
import type { Thread } from '@/pages/chat/model/openapi';

/** The chat's model was withdrawn: the session's models loaded without it. */
function useModelWithdrawn(thread: Thread) {
  const models = useComposerModels();
  return Boolean(
    thread.permittedModelId &&
    models.loaded &&
    !findThreadModel(models.models, thread),
  );
}

/**
 * The open chat's composer with its notices, or the offer of a new chat
 * when the chat's model is no longer available.
 */
export function ChatConversationComposer({
  thread,
}: Readonly<{ thread: ConversationThreadState }>) {
  const { t } = useTranslation('chat');
  const navigate = useNavigate();
  const withdrawn = useModelWithdrawn(thread.thread);
  if (withdrawn) {
    return (
      <Notices.UnavailableModel
        onNewChat={() => void navigate({ to: '/chat' })}
      />
    );
  }
  return (
    <>
      <p className="mb-2 text-center text-xs text-muted-foreground">
        {t('chat.inputDisclaimer')}
      </p>
      <Notices.AcademyGate
        className="mb-2"
        onOpenAcademy={() => void navigate({ to: '/academy' })}
      />
      <Notices.ProviderFault />
      <ThreadComposer thread={thread.thread} />
    </>
  );
}

/** Knowledge bases and integrations attach to the chat right away. */
function ThreadComposer({ thread }: Readonly<{ thread: Thread }>) {
  const knowledgeBaseAttachment = useKnowledgeBaseAttachment({
    threadId: thread.id,
  });
  const integrationAttachment = useMcpIntegrationAttachment({
    threadId: thread.id,
  });
  const knowledgeBases = useWebKnowledgeBases({
    attached: thread.knowledgeBases,
    attach: (knowledgeBase) =>
      knowledgeBaseAttachment.addKnowledgeBase(knowledgeBase.id),
    detach: knowledgeBaseAttachment.removeKnowledgeBase,
  });
  const integrations = useWebIntegrations({
    attached: thread.mcpIntegrations,
    attach: (integration) =>
      integrationAttachment.addIntegration(integration.id),
    detach: integrationAttachment.removeIntegration,
  });
  return (
    <WebComposer knowledgeBases={knowledgeBases} integrations={integrations} />
  );
}
