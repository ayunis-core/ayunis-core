import type {
  ChatConfig,
  ChatStartOrigin,
} from '#/shared/config/chat-config.ts';
import type { ChatStartRequest } from '#/screens/new-chat/model/chat-start.ts';
import {
  useComposerEnvironment,
  StartComposer,
  type NewChatStart,
} from '#/widgets/composer/index.ts';
import { AcademyGateNotice } from '#/features/model-presentation/index.ts';
import type { ChatRunLifecycle } from '#/shared/lib/run-lifecycle.ts';
import { useChatStart } from '#/screens/new-chat/model/use-chat-start.ts';
import { ChatClientProvider } from '#/shared/api/chat-client-context.tsx';

export interface NewChatContext {
  readonly workspaceId?: string;
  readonly origin?: ChatStartOrigin;
}

/** The chat a composer's send starts, with what the surface attached. */
export function chatStartRequest(
  start: NewChatStart,
  config: Pick<ChatConfig, 'knowledgeBases' | 'integrations'>,
  context: NewChatContext,
): ChatStartRequest {
  return {
    text: start.text,
    images: start.images ?? [],
    modelId: start.mode ? undefined : start.modelId,
    mode: start.mode,
    isAnonymous: start.isAnonymous,
    workspaceId: context.workspaceId,
    origin: context.origin,
    skillId: start.skillId,
    voiceInput: start.voiceInput,
    sources: start.sources,
    onSourceStatus: start.onSourceStatus,
    knowledgeBases: config.knowledgeBases?.attached ?? [],
    integrations: config.integrations?.attached ?? [],
  };
}

export interface NewChatComposerProps {
  readonly config: Pick<
    ChatConfig,
    | 'layout'
    | 'drafts'
    | 'acquireMicrophone'
    | 'knowledgeBases'
    | 'integrations'
    | 'tourTargets'
    | 'events'
    | 'client'
  >;
  /** Shares runs with the `Conversation` that opens the started chat. */
  readonly lifecycle: ChatRunLifecycle;
  /** Files the chat under this workspace. */
  readonly workspaceId?: string;
  /** Why the chat exists, e.g. a notification; a plain chat without it. */
  readonly origin?: ChatStartOrigin;
  /** A model id or `mode:<mode>` preferred over the user's default. */
  readonly initialModel?: string;
  readonly placeholder?: string;
}

/**
 * A composer embedded in another page that starts a chat with what it was
 * given and reports it through `events.onThreadStarted`, without settling.
 */
export function NewChatComposer(props: NewChatComposerProps) {
  return (
    <ChatClientProvider client={props.config.client}>
      <StartingComposer {...props} />
    </ChatClientProvider>
  );
}

function StartingComposer(props: NewChatComposerProps) {
  const { config } = props;
  const environment = useComposerEnvironment();
  const chat = useChatStart({
    lifecycle: props.lifecycle,
    events: config.events,
    settleMs: 0,
  });
  const { onNavigate } = config.events;
  return (
    <div>
      {environment.academyGated && (
        <AcademyGateNotice
          className="mb-2"
          onOpenAcademy={
            onNavigate ? () => onNavigate({ kind: 'academy' }) : undefined
          }
        />
      )}
      <StartComposer
        config={config}
        initialModel={props.initialModel}
        placeholder={props.placeholder}
        busy={chat.busy}
        onStart={(start, accepted) =>
          void chat.start(
            chatStartRequest(start, config, {
              workspaceId: props.workspaceId,
              origin: props.origin,
            }),
            accepted,
          )
        }
        onStop={chat.stop}
      />
    </div>
  );
}
