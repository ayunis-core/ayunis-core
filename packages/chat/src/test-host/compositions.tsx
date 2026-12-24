import type { ComponentProps, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import {
  ThreadProvider,
  useThread,
  type ChatCreatedThread,
  type ChatStartOptions,
  type ClientToolDispatch,
  type ThreadRunEvents,
} from '#/engine.ts';
import type { ClientToolRegistration } from '#/tool-cards.ts';
import {
  Composer,
  History,
  NewChat,
  Notices,
  Thread,
  ThreadMenu,
  useThreadModel,
  type ThreadEvents,
  type ThreadRootProps,
} from '#/ui.ts';

/*
 * The screens a neutral host composes from the parts. They know no surface:
 * what differs between the tests comes in as a `HostConfig`.
 */

export interface HostEvents extends ThreadRunEvents, ThreadEvents {
  readonly onNewChat: () => void;
  readonly onThreadCreated?: (created: ChatCreatedThread) => void;
  readonly onThreadDeleted?: (threadId: string) => void;
}

export interface HostConfig<Context = unknown, Outcome = unknown> {
  /** Changes when the signed-in principal does. */
  readonly sessionKey?: string;
  readonly layout: 'page' | 'narrow';
  readonly events: HostEvents;
  readonly toolCards?: NonNullable<ThreadRootProps['toolCards']>;
  readonly clientTools?: ClientToolDispatch<
    Context,
    Outcome,
    ClientToolRegistration<Context, Outcome>
  >;
  readonly messageContext?: () => unknown;
  readonly acquireMicrophone?: NonNullable<
    ComponentProps<typeof Composer.Voice>['acquireMicrophone']
  >;
}

interface HostComposerProps {
  readonly config: Pick<HostConfig, 'layout' | 'acquireMicrophone'>;
  readonly startOptions?: ChatStartOptions;
  readonly initialModel?: string;
  /** Further items of the plus menu. */
  readonly addMenu?: ReactNode;
}

export function HostComposer({
  config,
  startOptions,
  initialModel,
  addMenu,
}: HostComposerProps) {
  return (
    <Composer.Root initialModel={initialModel} startOptions={startOptions}>
      <Composer.Frame>
        <Composer.Attachments />
        <Composer.Input />
        <Composer.Toolbar>
          <Composer.ToolbarGroup>
            <Composer.AddAttachment>{addMenu}</Composer.AddAttachment>
            <Composer.Anonymous />
          </Composer.ToolbarGroup>
          <Composer.ToolbarEnd>
            <div className="min-w-0">
              <Composer.ModelPicker
                modelList={
                  config.layout === 'narrow' ? 'submenu' : 'responsive'
                }
              />
            </div>
            <Composer.ToolbarGroup>
              <Composer.Voice acquireMicrophone={config.acquireMicrophone} />
              <Composer.Send />
            </Composer.ToolbarGroup>
          </Composer.ToolbarEnd>
        </Composer.Toolbar>
      </Composer.Frame>
    </Composer.Root>
  );
}

/** An existing chat: its header with the chat's menu, messages and composer. */
export function HostConversation<Context, Outcome>({
  config,
  threadId,
}: Readonly<{ config: HostConfig<Context, Outcome>; threadId: string }>) {
  return (
    <ThreadProvider
      key={config.sessionKey}
      threadId={threadId}
      clientTools={config.clientTools}
      events={config.events}
      messageContext={config.messageContext}
    >
      <HostConversationScreen config={config} />
    </ThreadProvider>
  );
}

function HostConversationScreen<Context, Outcome>({
  config,
}: Readonly<{ config: HostConfig<Context, Outcome> }>) {
  const { t } = useTranslation('chat');
  const thread = useThread();
  if (thread.kind === 'loading' && thread.failed) {
    return (
      <div>
        <p role="alert">{t('chat.conversation.loadFailed')}</p>
        <Button data-testid="chat-thread-retry" onClick={thread.retry}>
          {t('chat.conversation.retry')}
        </Button>
      </div>
    );
  }
  if (thread.kind !== 'thread') {
    return <p role="status">{t('chat.conversation.loading')}</p>;
  }
  return (
    <Thread.Root
      toolCards={config.toolCards}
      clientTools={config.clientTools?.registry}
      events={config.events}
    >
      <Thread.Viewport>
        <Thread.Messages />
      </Thread.Viewport>
      <Thread.Header>
        <header>
          <h1>{thread.title}</h1>
          <Thread.AnonymousBadge />
          <ThreadMenu.Root onThreadDeleted={config.events.onThreadDeleted}>
            <ThreadMenu.Rename />
            <ThreadMenu.Delete />
          </ThreadMenu.Root>
        </header>
      </Thread.Header>
      <Thread.Footer>
        <Thread.ScrollToBottom />
        <HostConversationFooter config={config} />
      </Thread.Footer>
    </Thread.Root>
  );
}

function HostConversationFooter({
  config,
}: Readonly<{
  config: Pick<HostConfig, 'layout' | 'acquireMicrophone' | 'events'>;
}>) {
  const { unavailable } = useThreadModel();
  if (unavailable) {
    return <Notices.UnavailableModel onNewChat={config.events.onNewChat} />;
  }
  return (
    <>
      <Notices.AcademyGate />
      <Notices.ProviderFault />
      <HostComposer config={config} />
    </>
  );
}

/** A chat to start, with a greeting. */
export function HostNewChat({
  config,
  greeting,
  initialModel,
}: Readonly<{
  config: HostConfig;
  greeting: string;
  initialModel?: string;
}>) {
  return (
    <NewChat.Root
      key={config.sessionKey}
      layout={config.layout}
      messageContext={config.messageContext}
      onThreadCreated={config.events.onThreadCreated}
    >
      <NewChat.Backdrop />
      <NewChat.Stage>
        <NewChat.Greeting title={greeting} />
        <NewChat.ComposerStack>
          <Notices.AcademyGate />
          <HostComposer config={config} initialModel={initialModel} />
        </NewChat.ComposerStack>
        <NewChat.Dock />
      </NewChat.Stage>
    </NewChat.Root>
  );
}

/** A composer placed in a page; the chat it starts opens without settling. */
export function HostChatStarter({
  config,
  startOptions,
  initialModel,
  addMenu,
}: Readonly<{
  config: Pick<
    HostConfig,
    'layout' | 'acquireMicrophone' | 'events' | 'messageContext'
  >;
  startOptions?: ChatStartOptions;
  initialModel?: string;
  addMenu?: ReactNode;
}>) {
  return (
    <ThreadProvider
      threadId={null}
      messageContext={config.messageContext}
      onThreadCreated={config.events.onThreadCreated}
    >
      <Notices.AcademyGate />
      <HostComposer
        config={config}
        startOptions={startOptions}
        initialModel={initialModel}
        addMenu={addMenu}
      />
    </ThreadProvider>
  );
}

/** The session's chats, each opening through `onSelect`. */
export function HostHistory({
  config,
  onSelect,
}: Readonly<{
  config: Pick<HostConfig, 'sessionKey' | 'layout' | 'events'>;
  onSelect: (threadId: string) => void;
}>) {
  return (
    <History.Root
      key={config.sessionKey}
      onSelect={onSelect}
      onThreadDeleted={config.events.onThreadDeleted}
    >
      <History.LoadError />
      <History.Loading />
      <History.Empty onNewChat={config.events.onNewChat} />
      <History.List />
      <History.Pagination compact={config.layout === 'narrow'} />
    </History.Root>
  );
}
