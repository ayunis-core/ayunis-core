import type {
  ChatConfig,
  ChatStartOrigin,
} from '#/shared/config/chat-config.ts';
import { ThreadProvider } from '#/engine/index.ts';
import { Notices } from '#/parts/notices/index.ts';
import {
  ConfiguredComposer,
  startOptionsFrom,
} from '#/screens/composer/index.ts';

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
  const { onNavigate } = config.events;
  return (
    <ThreadProvider
      threadId={null}
      messageContext={config.messageContext}
      onThreadCreated={config.events.onThreadCreated}
    >
      <div>
        <Notices.AcademyGate
          className="mb-2"
          onOpenAcademy={
            onNavigate ? () => onNavigate({ kind: 'academy' }) : undefined
          }
        />
        <ConfiguredComposer
          config={config}
          initialModel={props.initialModel}
          placeholder={props.placeholder}
          startOptions={startOptionsFrom(config, {
            workspaceId: props.workspaceId,
            origin: props.origin,
          })}
        />
      </div>
    </ThreadProvider>
  );
}
