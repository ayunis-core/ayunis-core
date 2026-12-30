import {
  useEffect,
  useEffectEvent,
  useMemo,
  type ComponentProps,
  type RefObject,
} from 'react';
import type { GetThreadResponseDto } from '@ayunis/api-client/schemas';
import { sentPrompts } from '#/screens/conversation/lib/sent-prompts.ts';
import type { ChatViewConfig } from '#/shared/config/chat-config.ts';
import {
  ConfiguredComposer,
  type ConfiguredComposerRef,
} from '#/widgets/composer/index.ts';
import { UnavailableModelNotice } from '#/features/model-presentation/index.ts';
import type { ChatRunLifecycle } from '#/shared/lib/run-lifecycle.ts';
import { ThreadComposerNotices, useThreadComposer } from './thread-composer';
import type { useConversationRun } from '#/screens/conversation/model/use-conversation-run.ts';

type ConversationRun = ReturnType<typeof useConversationRun>;

interface ConversationComposerProps {
  readonly run: ConversationRun;
  readonly config: ChatViewConfig;
  readonly lifecycle: ChatRunLifecycle;
  readonly thread: GetThreadResponseDto;
  readonly draft: ComponentProps<typeof ConfiguredComposer>['draft'];
  readonly composerRef: RefObject<ConfiguredComposerRef | null>;
  readonly pendingSubmission: string | null;
  readonly isDeferred: boolean;
  readonly hasProcessingSources: boolean;
}

export function ConversationComposer(props: ConversationComposerProps) {
  const { run, config, thread, pendingSubmission } = props;
  const prompts = useMemo(
    () => sentPrompts(run.messages, run.piiMasks, pendingSubmission),
    [run.messages, run.piiMasks, pendingSubmission],
  );
  const composer = useThreadComposer(thread);
  useHostMessageRequests(
    props,
    !composer.unavailable && !composer.features.sendDisabled,
  );
  if (composer.unavailable) {
    return <UnavailableModelNotice onNewChat={config.events.onNewChat} />;
  }
  return (
    <>
      <ThreadComposerNotices
        model={composer.model}
        academyGated={composer.academyGated}
        events={config.events}
      />
      <ConfiguredComposer
        ref={props.composerRef}
        config={config}
        features={composer.features}
        threadId={thread.id}
        draft={props.draft}
        sentPrompts={prompts}
        isSubmitting={!run.isStreaming && pendingSubmission != null}
        isStreaming={run.isStreaming}
        isCheckingForRun={run.isCheckingForRun}
        onSend={conversationSend(props)}
        onStop={conversationStop(props)}
      />
    </>
  );
}

/** Sends what the host asks for like a typed message, when one could be sent now. */
function useHostMessageRequests(
  props: ConversationComposerProps,
  canSend: boolean,
) {
  const { lifecycle, thread } = props;
  const handle = useEffectEvent((text: string): boolean => {
    const { run, pendingSubmission, isDeferred } = props;
    const busy =
      run.isStreaming ||
      run.isCheckingForRun ||
      pendingSubmission !== null ||
      isDeferred;
    if (!canSend || busy) return false;
    conversationSend(props)({ text }, () => undefined);
    return true;
  });
  useEffect(
    () => lifecycle.subscribeToMessageRequests(thread.id, handle),
    [lifecycle, thread.id],
  );
}

/**
 * The composer empties as soon as a message is sent; a message that fails
 * comes back into it. While files are processing the message waits for them.
 */
function conversationSend({
  run,
  lifecycle,
  thread,
  hasProcessingSources,
}: ConversationComposerProps): ComponentProps<
  typeof ConfiguredComposer
>['onSend'] {
  return (input, accepted) => {
    accepted();
    lifecycle.startSubmission(thread.id, {
      text: input.text,
      images: input.images?.map(({ file }) => file),
    });
    if (hasProcessingSources) {
      lifecycle.deferThreadRun({
        threadId: thread.id,
        text: input.text,
        images: input.images ?? [],
        skillId: input.skillId,
        voiceInput: input.voiceInput,
        messageCountBeforeSend: thread.messages.length,
      });
      return;
    }
    void run.send(input, () => undefined);
  };
}

/** Stops a running answer, or takes back a message still waiting for its files. */
function conversationStop({
  run,
  config,
  lifecycle,
  thread,
  isDeferred,
}: ConversationComposerProps) {
  const hasCancelTransport = Boolean(config.client.runs.cancel);
  const canStopRun = run.isRunCancellable && hasCancelTransport;
  if (!canStopRun && !isDeferred) return undefined;
  return () => {
    if (lifecycle.cancelDeferredThreadRun(thread.id)) {
      lifecycle.completeSubmission(thread.id, true);
      return;
    }
    if (
      canStopRun ||
      (hasCancelTransport && lifecycle.isThreadRunActive(thread.id))
    ) {
      run.stop();
      lifecycle.resetSubmission(thread.id);
    }
  };
}
