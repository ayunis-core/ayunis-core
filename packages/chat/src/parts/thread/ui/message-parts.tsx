import { Fragment, type ReactNode } from 'react';
import { cn } from '@ayunis/ui/lib/cn';
import { useThread } from '#/engine/index.ts';
import { Markdown } from '#/shared/ui/markdown/index.ts';
import {
  CompactionStatus,
  ConversationMessageImage,
  ResponseStartOrb,
  RoutineNudgeNotice,
} from '#/widgets/message-list/index.ts';
import { AgentRunTimeline } from '#/widgets/timeline/index.ts';
import {
  messageImages,
  messageTexts,
  useMessageScope,
  type AssistantMessageScope,
  type UserMessageScope,
} from '#/parts/thread/model/message-scope.ts';
import { useThreadEvents } from '#/parts/thread/model/thread-events.ts';

interface PartProps {
  readonly className?: string;
}

interface ContainerProps extends PartProps {
  readonly children?: ReactNode;
}

/** The message's frame: a prompt on the right, an answer on the left. */
export function Root({ className, children }: ContainerProps) {
  const scope = useMessageScope();
  const state = { 'data-role': scope.role, 'data-status': scope.status };
  if (scope.role === 'system') {
    return (
      <div className={className} {...state}>
        {children}
      </div>
    );
  }
  if (scope.role === 'user') {
    return (
      <div className={cn('flex flex-col items-end', className)} {...state}>
        {children}
      </div>
    );
  }
  return (
    <div
      className={cn(
        'flex flex-col items-start gap-2',
        !scope.isGrouped && 'mt-4',
        className,
      )}
      data-grouped={scope.isGrouped}
      {...state}
    >
      <div className="max-w-2xl min-w-0 space-y-1 w-full">{children}</div>
    </div>
  );
}

/** A prompt's text, an answer's timeline, or a reminder's notice. */
export function Content({ className }: PartProps) {
  const scope = useMessageScope();
  if (scope.role === 'assistant') {
    return <AnswerContent scope={scope} className={className} />;
  }
  const texts = messageTexts(scope.message);
  if (scope.role === 'system') {
    return (
      <RoutineNudgeNotice
        className={className}
        text={texts.map((content) => content.text).join('\n\n')}
      />
    );
  }
  if (texts.length === 0) return null;
  return (
    <div className={cn('space-y-2', className)}>
      {texts.map(({ text }, index) => (
        <Fragment key={`text-${index}-${text.slice(0, 50)}`}>
          <Markdown className="[&_p]:!my-0">{text}</Markdown>
        </Fragment>
      ))}
    </div>
  );
}

function AnswerContent({
  scope,
  className,
}: Readonly<{ scope: AssistantMessageScope; className?: string }>) {
  const { onOpenArtifact } = useThreadEvents();
  return (
    <div
      ref={scope.contentRef}
      className={cn('space-y-2 overflow-hidden w-full', className)}
      data-testid="assistant-message"
    >
      <AgentRunTimeline
        unit={scope.unit}
        threadId={scope.threadId}
        onOpenArtifact={onOpenArtifact}
      />
    </div>
  );
}

/** The images a prompt was sent with, loaded with the session's credentials. */
export function Attachments({ className }: PartProps) {
  const scope = useMessageScope();
  if (scope.role !== 'user') return null;
  const images = messageImages(scope.message);
  if (images.length === 0) return null;
  return (
    <div
      className={cn('flex flex-wrap gap-2', className)}
      data-count={images.length}
    >
      {images.map((image) => (
        <PromptImage key={`image-${image.index}`} scope={scope} {...image} />
      ))}
    </div>
  );
}

function PromptImage({
  scope,
  index,
  altText,
}: Readonly<{ scope: UserMessageScope; index: number; altText?: string }>) {
  return (
    <ConversationMessageImage
      threadId={scope.threadId}
      messageId={scope.message.id}
      index={index}
      altText={altText}
    />
  );
}

/**
 * Where an answer starts or continues: the response-start orb, or the
 * compaction status while the chat compacts its history.
 */
export function Status({ className }: PartProps) {
  const thread = useThread();
  const compacting = thread.kind === 'thread' && thread.isCompacting;
  return (
    <div
      className={className}
      data-status={compacting ? 'compacting' : 'starting'}
    >
      {compacting ? <CompactionStatus /> : <ResponseStartOrb />}
    </div>
  );
}
