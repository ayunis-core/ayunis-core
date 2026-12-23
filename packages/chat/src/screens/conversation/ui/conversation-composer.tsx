import { useEffect, useEffectEvent, useMemo } from 'react';
import {
  useChatRuntime,
  type ConversationComposer as ThreadComposerState,
  type ConversationThreadState,
} from '#/engine/index.ts';
import { sentPrompts } from '#/screens/conversation/lib/sent-prompts.ts';
import type { ChatViewConfig } from '#/shared/config/chat-config.ts';
import { ConfiguredComposer } from '#/widgets/composer/index.ts';
import { UnavailableModelNotice } from '#/features/model-presentation/index.ts';
import { ThreadComposerNotices, useThreadComposer } from './thread-composer';

interface ConversationComposerProps {
  readonly config: ChatViewConfig;
  readonly thread: ConversationThreadState;
  readonly composer: ThreadComposerState;
}

export function ConversationComposer(props: ConversationComposerProps) {
  const { config, thread, composer } = props;
  const { messages, piiMasks, pendingSubmission } = thread;
  const prompts = useMemo(
    () => sentPrompts(messages, piiMasks, pendingSubmission),
    [messages, piiMasks, pendingSubmission],
  );
  const controls = useThreadComposer(thread.thread);
  useHostMessageRequests(
    props,
    !controls.unavailable && !controls.features.sendDisabled,
  );
  if (controls.unavailable) {
    return <UnavailableModelNotice onNewChat={config.events.onNewChat} />;
  }
  return (
    <>
      <ThreadComposerNotices
        model={controls.model}
        academyGated={controls.academyGated}
        events={config.events}
      />
      <ConfiguredComposer
        ref={composer.ref}
        config={config}
        features={controls.features}
        threadId={thread.threadId}
        draft={composer.draft}
        sentPrompts={prompts}
        isSubmitting={composer.isSubmitting}
        isStreaming={thread.isStreaming}
        isCheckingForRun={thread.isCheckingForRun}
        onSend={composer.send}
        onStop={composer.stop}
      />
    </>
  );
}

/** Sends what the host asks for like a typed message, when one could be sent now. */
function useHostMessageRequests(
  props: ConversationComposerProps,
  canSend: boolean,
) {
  const { runs } = useChatRuntime();
  const { threadId } = props.thread;
  const handle = useEffectEvent((text: string): boolean => {
    const { thread, composer } = props;
    const busy =
      thread.isStreaming ||
      thread.isCheckingForRun ||
      thread.pendingSubmission !== null ||
      thread.isDeferred;
    if (!canSend || busy) return false;
    composer.send({ text }, () => undefined);
    return true;
  });
  useEffect(
    () => runs.subscribeToMessageRequests(threadId, handle),
    [runs, threadId],
  );
}
