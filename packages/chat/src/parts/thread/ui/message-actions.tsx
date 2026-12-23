import type { ReactNode, RefObject } from 'react';
import { cn } from '@ayunis/ui/lib/cn';
import { usePiiMasks } from '#/shared/ui/markdown/index.ts';
import { resolvedPromptText } from '#/shared/lib/sent-prompts.ts';
import {
  CopyMessageButton,
  copyableMessageContent,
  EditMessageButton,
  ReadAloudAction,
  RegenerateAnswerButton,
} from '#/widgets/message-list/index.ts';
import {
  messageTexts,
  useMessageScope,
  type AssistantMessageScope,
  type MessageScope,
  type UserMessageScope,
} from '#/parts/thread/model/message-scope.ts';
import { useThreadEvents } from '#/parts/thread/model/thread-events.ts';

interface PartProps {
  readonly className?: string;
}

function answerHasText({ unit }: AssistantMessageScope): boolean {
  return unit.blocks.some((block) => block.kind === 'text');
}

function promptHasText({ message }: UserMessageScope): boolean {
  return messageTexts(message).length > 0;
}

function hasActions(scope: MessageScope): boolean {
  if (scope.role === 'system') return false;
  if (scope.role === 'user') return promptHasText(scope);
  return answerHasText(scope) || Boolean(scope.regenerate);
}

/** The row of actions under a message; none for a message without any. */
export function Root({
  className,
  children,
}: PartProps & { readonly children?: ReactNode }) {
  const scope = useMessageScope();
  if (!hasActions(scope)) return null;
  return (
    <div className={cn('flex items-center gap-0.5', className)}>{children}</div>
  );
}

/** Copies a prompt with its masked values resolved, or an answer's text. */
export function Copy({ className }: PartProps) {
  const scope = useMessageScope();
  if (scope.role === 'user') {
    if (!promptHasText(scope)) return null;
    return <CopyPrompt scope={scope} className={className} />;
  }
  if (scope.role !== 'assistant' || !answerHasText(scope)) return null;
  return <CopyAnswer contentRef={scope.contentRef} className={className} />;
}

function CopyPrompt({
  scope,
  className,
}: Readonly<{ scope: UserMessageScope; className?: string }>) {
  const masks = usePiiMasks();
  const { onMessageCopied } = useThreadEvents();
  return (
    <CopyMessageButton
      className={className}
      getContent={() => ({ text: resolvedPromptText(scope.message, masks) })}
      onCopied={() => onMessageCopied?.('user')}
    />
  );
}

function CopyAnswer({
  contentRef,
  className,
}: Readonly<{
  contentRef: RefObject<HTMLDivElement | null>;
  className?: string;
}>) {
  const { onMessageCopied } = useThreadEvents();
  function getContent() {
    const nodes = contentRef.current?.querySelectorAll(
      '[data-copyable="true"]',
    );
    if (!nodes?.length) return null;
    const parts = Array.from(nodes, copyableMessageContent);
    return {
      html: parts.map(({ html }) => html).join('<br><br>'),
      text: parts.map(({ text }) => text).join('\n\n'),
    };
  }
  return (
    <CopyMessageButton
      className={className}
      getContent={getContent}
      onCopied={() => onMessageCopied?.('assistant')}
    />
  );
}

/** Opens a sent prompt for editing; disabled while a run would overwrite it. */
export function Edit({ className }: PartProps) {
  const scope = useMessageScope();
  const masks = usePiiMasks();
  if (scope.role !== 'user' || scope.message.role !== 'user') return null;
  if (!promptHasText(scope)) return null;
  const { message, edit } = scope;
  return (
    <EditMessageButton
      className={className}
      getText={() => resolvedPromptText(message, masks)}
      disabled={!scope.canEdit}
      onSave={(text) => edit(message.id, text)}
    />
  );
}

/** Replaces the last answer; only the last answer offers it. */
export function Regenerate({ className }: PartProps) {
  const scope = useMessageScope();
  if (scope.role !== 'assistant' || !scope.regenerate) return null;
  return (
    <RegenerateAnswerButton
      className={className}
      disabled={!scope.canRegenerate}
      onRegenerate={scope.regenerate}
    />
  );
}

/**
 * Reads a finished answer aloud; nothing while it streams, for an answer
 * without speakable text, or when the session can't read aloud.
 */
export function ReadAloud({ className }: PartProps) {
  const scope = useMessageScope();
  if (scope.role !== 'assistant' || !answerHasText(scope)) return null;
  return (
    <ReadAloudAction
      className={className}
      unit={scope.unit}
      contentRef={scope.contentRef}
    />
  );
}
