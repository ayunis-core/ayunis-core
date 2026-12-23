import type {
  ChatConfig,
  ChatStartOrigin,
} from '#/shared/config/chat-config.ts';
import {
  useComposerEnvironment,
  StartComposer,
} from '#/widgets/composer/index.ts';
import { AcademyGateNotice } from '#/features/model-presentation/index.ts';
import {
  ThreadProvider,
  useComposer,
  type ChatStartOptions,
} from '#/engine/index.ts';
import { useCreatedThreadReport } from '#/screens/new-chat/model/use-created-thread-report.ts';

export interface NewChatContext {
  readonly workspaceId?: string;
  readonly origin?: ChatStartOrigin;
}

/** What a new chat starts with besides its message: what the surface attached. */
export function startOptionsFrom(
  config: Pick<ChatConfig, 'knowledgeBases' | 'integrations'>,
  { workspaceId, origin }: NewChatContext,
): ChatStartOptions {
  return {
    thread: { workspaceId, origin },
    knowledgeBases: config.knowledgeBases?.attached ?? [],
    integrations: config.integrations?.attached ?? [],
  };
}

export interface NewChatComposerProps {
  readonly config: Pick<
    ChatConfig,
    | 'layout'
    | 'acquireMicrophone'
    | 'knowledgeBases'
    | 'integrations'
    | 'tourTargets'
    | 'events'
    | 'messageContext'
  >;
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
 * given and reports it through `events.onThreadCreated`, without settling.
 */
export function NewChatComposer(props: NewChatComposerProps) {
  const { config } = props;
  const report = useCreatedThreadReport(0, config.events.onThreadCreated);
  return (
    <ThreadProvider
      threadId={null}
      messageContext={config.messageContext}
      onThreadCreated={report.created}
    >
      <StartingComposer {...props} />
    </ThreadProvider>
  );
}

function StartingComposer(props: NewChatComposerProps) {
  const { config } = props;
  const environment = useComposerEnvironment();
  const composer = useComposer();
  if (composer.kind !== 'new') throw new Error('Not a new chat');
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
        draft={composer.draft}
        initialModel={props.initialModel}
        placeholder={props.placeholder}
        busy={composer.busy}
        onStart={(start, accepted) =>
          composer.send(
            start,
            accepted,
            startOptionsFrom(config, {
              workspaceId: props.workspaceId,
              origin: props.origin,
            }),
          )
        }
        onStop={composer.stop}
      />
    </div>
  );
}
