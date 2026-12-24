import type { CreateThreadDto } from '@ayunis/api-client/schemas';
import { ThreadProvider } from '@ayunis/chat/engine';
import { Notices } from '@ayunis/chat/ui';
import {
  WebComposer,
  newChatStartOptions,
  useNewChatResources,
  useWebChatEvents,
} from '@/widgets/chat-input';
import { useWebChatCreated } from '@/features/chat-initiation';

/** What a route loads before the composer renders, so its model is preselected. */
export interface ChatStarterDefaults {
  /** A model id or `mode:<mode>`. */
  selectedModelId?: string;
}

interface ChatStarterProps extends ChatStarterDefaults {
  workspaceId?: string;
  origin?: NonNullable<CreateThreadDto['origin']>;
  placeholder?: string;
}

/**
 * The full chat composer embedded in a page other than the new-chat page.
 * It starts the chat with the workspace and origin fixed, and the chat opens
 * right away, without the new chat's settle.
 */
export function ChatStarter({
  workspaceId,
  origin,
  placeholder,
  selectedModelId,
}: Readonly<ChatStarterProps>) {
  const resources = useNewChatResources();
  const onThreadCreated = useWebChatCreated();
  const { onNavigate } = useWebChatEvents();

  return (
    <ThreadProvider threadId={null} onThreadCreated={onThreadCreated}>
      <div>
        <Notices.AcademyGate
          className="mb-2"
          onOpenAcademy={() => onNavigate({ kind: 'academy' })}
        />
        <WebComposer
          knowledgeBases={resources.knowledgeBases}
          integrations={resources.integrations}
          placeholder={placeholder}
          initialModel={selectedModelId}
          startOptions={newChatStartOptions({ workspaceId, origin }, resources)}
        />
      </div>
    </ThreadProvider>
  );
}
