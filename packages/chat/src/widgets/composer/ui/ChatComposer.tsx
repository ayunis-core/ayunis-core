import type { ComponentProps, ReactNode } from 'react';
import TextareaAutosize from 'react-textarea-autosize';
import { Card, CardContent } from '@ayunis/ui/components/card';
import { cn } from '@ayunis/ui/lib/cn';
import { ChatInputExpandable } from './ChatInputExpandable';
import { PendingImageThumbnail } from '#/features/attachments/index.ts';

export type ChatInputSubmissionState = 'idle' | 'submitting' | 'streaming';

/** The composer's card; its children stack from attachments down to the toolbar. */
export function ComposerCard({
  state,
  dragging,
  className,
  children,
}: Readonly<{
  state: ChatInputSubmissionState;
  dragging: boolean;
  className?: string;
  children?: ReactNode;
}>) {
  return (
    <Card
      className={cn(
        'chat-input-shell__card py-3 sm:py-4',
        dragging && 'border-2 border-dashed border-primary bg-primary/5',
        state !== 'idle' && !dragging && 'bg-card',
        className,
      )}
      data-dragging={dragging}
    >
      <CardContent className="px-(--chat-input-content-padding)">
        <div className="chat-input-body flex flex-col gap-4">{children}</div>
      </CardContent>
    </Card>
  );
}

export function PendingImages({
  images,
  onRemove,
}: Readonly<{
  images: ReadonlyArray<{
    id: string;
    preview: string;
    file: Pick<File, 'name'>;
  }>;
  onRemove: (imageId: string) => void;
}>) {
  if (images.length === 0) return null;
  return (
    <ChatInputExpandable show>
      <div className="flex flex-wrap gap-2 items-center pt-0">
        {images.map((image) => (
          <PendingImageThumbnail
            key={image.id}
            image={image}
            onRemove={onRemove}
          />
        ))}
      </div>
    </ChatInputExpandable>
  );
}

export function ComposerTextarea({
  state,
  animateHeight,
  className,
  ...textarea
}: ComponentProps<typeof TextareaAutosize> & {
  readonly state: ChatInputSubmissionState;
  readonly animateHeight: boolean;
}) {
  return (
    <TextareaAutosize
      {...textarea}
      minRows={1}
      maxRows={10}
      autoFocus
      readOnly={state === 'submitting'}
      className={cn(
        'chat-input-shell__textarea border-0 border-none bg-transparent rounded-none resize-none focus:outline-none p-0',
        animateHeight && 'chat-input-shell__textarea--animate',
        state !== 'idle' && 'opacity-90',
        state === 'submitting' && 'cursor-not-allowed',
        state === 'streaming' && 'cursor-text',
        className,
      )}
      data-testid="input"
    />
  );
}

export { ChatInputExpandable } from './ChatInputExpandable';
export { canSubmitMessage } from '#/widgets/composer/lib/can-submit-message.ts';
export {
  createMemoryChatDraftStorage,
  useChatDraft,
  type ChatDraftStorage,
} from '#/engine/index.ts';
export { usePendingImages } from '#/features/attachments/index.ts';
export { useVoiceRecording } from '#/features/voice/index.ts';
export {
  MAX_IMAGES,
  MAX_IMAGE_SIZE_BYTES,
  MAX_IMAGE_SIZE_MIB,
  MAX_TOTAL_IMAGE_SIZE_BYTES,
  MAX_TOTAL_IMAGE_SIZE_MIB,
} from '#/features/attachments/index.ts';
export { ProcessingGlow } from './ProcessingGlow';
export { usePromptHistory } from '#/widgets/composer/lib/use-prompt-history.ts';
export { useDraftCursorAtEnd } from '#/widgets/composer/lib/use-draft-cursor-at-end.ts';
export {
  insertTextPreservingUndo,
  type TextInsertionPoint,
} from '#/widgets/composer/lib/insert-text.ts';
export { useImagePaste } from '#/features/attachments/index.ts';
export { AnonymousButton } from './AnonymousButton';
export { SkillBadge } from './SkillBadge';
