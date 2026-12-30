import type { ClipboardEvent, KeyboardEvent, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@ayunis/ui/lib/cn';
import type { ChatResourceSummary } from '#/engine/index.ts';
import { ChatAttachments } from '#/features/attachments/index.ts';
import {
  ChatInputExpandable,
  ComposerCard,
  ComposerTextarea,
  insertTextPreservingUndo,
  PendingImages,
  useDraftCursorAtEnd,
  usePromptHistory,
} from '#/widgets/composer/index.ts';
import { useComposerScope } from '#/parts/composer/model/composer-scope.ts';

interface PartProps {
  readonly className?: string;
}

interface ContainerProps extends PartProps {
  readonly children?: ReactNode;
}

/** The composer's card: attachments, the message and the toolbar, stacked. */
export function Frame({ className, children }: ContainerProps) {
  const { state, dragging } = useComposerScope();
  return (
    <ComposerCard state={state} dragging={dragging} className={className}>
      {children}
    </ComposerCard>
  );
}

/** Resources attached to the chat, shown as chips with the files. */
interface AttachedResources<Item extends ChatResourceSummary> {
  readonly attached: readonly Item[];
  readonly detach?: (id: string) => void;
}

export interface AttachmentsProps extends PartProps {
  readonly knowledgeBases?: AttachedResources<ChatResourceSummary>;
  readonly integrations?: AttachedResources<
    ChatResourceSummary & { readonly logoUrl?: string | null }
  >;
}

/**
 * The message's files with their upload and processing state, the given
 * knowledge bases and integrations, and the images to send with it.
 */
export function Attachments({
  className,
  knowledgeBases,
  integrations,
}: AttachmentsProps) {
  const { features, images } = useComposerScope();
  const attachedKnowledgeBases = knowledgeBases?.attached ?? [];
  const attachedIntegrations = integrations?.attached ?? [];
  const hasSources = features.sources.some(
    ({ createdBy }) => createdBy !== 'system',
  );
  const hasChips =
    hasSources ||
    attachedKnowledgeBases.length > 0 ||
    attachedIntegrations.length > 0;
  return (
    <>
      {hasChips && (
        <ChatInputExpandable show className={className}>
          <ChatAttachments
            sources={features.sources}
            knowledgeBases={attachedKnowledgeBases}
            integrations={attachedIntegrations}
            onRemoveSource={features.removeSource}
            onRemoveKnowledgeBase={knowledgeBases?.detach}
            onRemoveIntegration={integrations?.detach}
          />
        </ChatInputExpandable>
      )}
      <PendingImages
        images={images.pendingImages}
        onRemove={images.removeImage}
      />
    </>
  );
}

function pasteWithUndo(event: ClipboardEvent<HTMLTextAreaElement>) {
  const text = event.clipboardData.getData('text/plain');
  if (text && insertTextPreservingUndo(event.currentTarget, text))
    event.preventDefault();
}

function isSend(event: KeyboardEvent<HTMLTextAreaElement>) {
  return (
    event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing
  );
}

/**
 * The message. Enter sends it, Shift+Enter breaks the line; in an empty
 * message the arrow keys recall the chat's earlier prompts.
 */
export function Input({
  className,
  placeholder: givenPlaceholder,
}: PartProps & { readonly placeholder?: string }) {
  const { t } = useTranslation('common');
  const scope = useComposerScope();
  const { draft, textarea } = scope;
  useDraftCursorAtEnd(textarea, scope.draftId);
  const recall = usePromptHistory(
    draft.message,
    draft.setMessage,
    scope.sentPrompts,
  );
  const placeholder = givenPlaceholder ?? t('chatInput.placeholder');
  return (
    <ComposerTextarea
      ref={textarea}
      className={className}
      state={scope.state}
      animateHeight={scope.animateHeight}
      value={draft.message}
      aria-label={placeholder}
      placeholder={placeholder}
      onChange={({ target }) => draft.setMessage(target.value)}
      onPaste={pasteWithUndo}
      onKeyDown={(event) => {
        if (scope.isSubmitting) return;
        if (isSend(event)) {
          event.preventDefault();
          scope.submit();
        } else {
          recall(event);
        }
      }}
      onFocus={() => scope.setFocused(true)}
      onBlur={() => scope.setFocused(false)}
    />
  );
}

/** The row of controls under the message. */
export function Toolbar({ className, children }: ContainerProps) {
  return (
    <div
      data-testid="chat-input-toolbar"
      className={cn('flex min-w-0 items-center gap-1 sm:gap-2', className)}
    >
      {children}
    </div>
  );
}

/** Controls that keep their size in the toolbar. */
export function ToolbarGroup({ className, children }: ContainerProps) {
  return (
    <div className={cn('flex shrink-0 items-center gap-1 sm:gap-2', className)}>
      {children}
    </div>
  );
}

/**
 * The rest of the toolbar, aligned to its end. What doesn't keep its size,
 * such as the model picker in a `min-w-0` box, shrinks first.
 */
export function ToolbarEnd({ className, children }: ContainerProps) {
  return (
    <div
      className={cn(
        'flex min-w-0 flex-1 items-center justify-end gap-1 sm:gap-2',
        className,
      )}
    >
      {children}
    </div>
  );
}
