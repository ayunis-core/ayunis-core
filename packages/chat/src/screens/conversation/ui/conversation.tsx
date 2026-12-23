import type { GetThreadResponseDto } from '@ayunis/api-client/schemas';
import {
  ThreadProvider,
  useComposer,
  useThread,
  type ConversationComposer as ThreadComposerState,
  type ConversationThreadState,
} from '#/engine/index.ts';
import { useSourceProcessingProgress } from '#/engine/thread/api/use-conversation-thread.ts';
import { ChatSurface } from './chat-surface';
import type { ConversationProps } from '#/shared/config/chat-conversation-config.ts';
import type { ChatConfig } from '#/shared/config/chat-config.ts';
import { ConversationComposer } from './conversation-composer';
import { ConversationHeader } from '#/widgets/conversation-header/index.ts';
import {
  ChatConversationContent,
  useConversationTimeline,
} from './chat-conversation-content';
import {
  ConversationLoadError,
  ConversationLoading,
} from './conversation-states';
import {
  sourceProcessingRun,
  sourceProcessingSteps,
} from '#/widgets/timeline/index.ts';

/**
 * An existing chat: its header, messages and composer, loaded by the package
 * in the session of the surrounding `ChatRuntimeProvider`.
 */
export function Conversation<Context, Outcome>(
  props: ConversationProps<Context, Outcome>,
) {
  const { config } = props;
  return (
    <ThreadProvider
      key={config.sessionKey}
      threadId={props.threadId}
      clientTools={config.clientTools}
      events={config.events}
      messageContext={config.messageContext}
    >
      <ConversationScreen config={config} />
    </ThreadProvider>
  );
}

function ConversationScreen<Context, Outcome>({
  config,
}: Readonly<{ config: ChatConfig<Context, Outcome> }>) {
  const thread = useThread();
  if (thread.kind === 'thread') {
    return <ConversationView config={config} thread={thread} />;
  }
  if (thread.kind === 'loading' && thread.failed) {
    return <ConversationLoadError onRetry={thread.retry} />;
  }
  return <ConversationLoading />;
}

function useProcessingActivity(
  thread: GetThreadResponseDto,
  processing: boolean,
) {
  const progress = useSourceProcessingProgress(thread.id, processing);
  const steps = sourceProcessingSteps(thread.sources, progress.data);
  return steps.length > 0 ? sourceProcessingRun(steps) : undefined;
}

function useConversationComposer(): ThreadComposerState {
  const composer = useComposer();
  if (composer.kind !== 'thread') throw new Error('Not an existing chat');
  return composer;
}

function ConversationView<Context, Outcome>({
  config,
  thread,
}: Readonly<{
  config: ChatConfig<Context, Outcome>;
  thread: ConversationThreadState;
}>) {
  const composer = useConversationComposer();
  return (
    <ChatSurface
      resetKey={thread.threadId}
      header={
        <ConversationHeader
          config={config}
          thread={thread.thread}
          title={thread.title}
        />
      }
      content={<ConversationContent config={config} thread={thread} />}
      composer={
        <ConversationComposer
          key={thread.threadId}
          config={config}
          thread={thread}
          composer={composer}
        />
      }
    />
  );
}

function ConversationContent<Context, Outcome>({
  config,
  thread,
}: Readonly<{
  config: ChatConfig<Context, Outcome>;
  thread: ConversationThreadState;
}>) {
  const processing = useProcessingActivity(
    thread.thread,
    thread.hasProcessingSources,
  );
  const timeline = useConversationTimeline(
    config.toolCards,
    config.events.onCodeCopied,
    config.clientTools?.registry,
  );
  const idle = !thread.isStreaming && !thread.isCheckingForRun;
  const settled = idle && thread.pendingSubmission === null;
  return (
    <ChatConversationContent
      config={config}
      threadId={thread.threadId}
      messages={thread.messages}
      masks={thread.piiMasks}
      isStreaming={thread.isStreaming}
      isCompacting={thread.isCompacting}
      canDecide={idle}
      decide={thread.decide}
      submitToolResult={thread.submitToolResult}
      timeline={timeline}
      pendingSubmission={thread.pendingSubmission}
      processing={processing}
      showOrb={!thread.hasProcessingSources}
      canEdit={settled}
      canRegenerate={settled && !thread.hasProcessingSources}
      regenerate={thread.regenerate}
    />
  );
}
