import { useEffect, useRef, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import {
  MAX_IMAGES,
  MAX_IMAGE_SIZE_MIB,
  MAX_TOTAL_IMAGE_SIZE_MIB,
  usePendingImages,
} from '#/features/attachments/index.ts';
import { showError } from '#/shared/lib/chat-toasts.ts';
import {
  canSubmitMessage,
  insertTextPreservingUndo,
  useComposerFileDrop,
  useComposerHeightAnimation,
  useComposerImagePaste,
} from '#/widgets/composer/index.ts';
import type { ComposerScope, ComposerSource } from './composer-scope';

type PendingImages = ReturnType<typeof usePendingImages>;

function isBusy(source: ComposerSource) {
  return (
    source.isStreaming ||
    source.isSubmitting ||
    source.isCheckingForRun ||
    source.features.sendDisabled
  );
}

function canSubmit(
  source: ComposerSource,
  images: PendingImages,
  text: string,
) {
  return canSubmitMessage({
    text,
    hasAttachments: images.pendingImages.length > 0,
    hasSkill: Boolean(source.skillId),
    busy: isBusy(source),
  });
}

function createSubmit(
  source: ComposerSource,
  images: PendingImages,
  voiceInput: RefObject<boolean>,
) {
  return (text = source.draft.message) => {
    if (!canSubmit(source, images, text)) return;
    source.onSend(
      {
        text,
        images: images.getImagesForContext(),
        skillId: source.skillId,
        voiceInput: voiceInput.current,
      },
      () => {
        source.draft.setMessage((current) => (current === text ? '' : current));
        images.clearImages();
      },
    );
  };
}

function useImageSelection(images: PendingImages) {
  const { t } = useTranslation('common');
  return (files: File[]) => {
    if (!files.length) return;
    const { oversizedRejected, limitExceeded, totalExceeded } =
      images.addImages(files);
    if (oversizedRejected) {
      showError(t('chatInput.imageTooLarge', { maxMiB: MAX_IMAGE_SIZE_MIB }));
    }
    if (limitExceeded) {
      showError(t('chatInput.imageLimitExceeded', { max: MAX_IMAGES }));
    }
    if (totalExceeded) {
      showError(
        t('chatInput.imageTotalTooLarge', {
          maxMiB: MAX_TOTAL_IMAGE_SIZE_MIB,
        }),
      );
    }
  };
}

function focusAtEnd(textarea: RefObject<HTMLTextAreaElement | null>) {
  const field = textarea.current;
  if (!field) return;
  field.focus();
  const end = field.value.length;
  field.setSelectionRange(end, end);
}

function appendTranscript(
  draft: ComposerSource['draft'],
  textarea: RefObject<HTMLTextAreaElement | null>,
  text: string,
) {
  const field = textarea.current;
  const insertion = field?.value ? ` ${text}` : text;
  if (field && insertTextPreservingUndo(field, insertion, 'end')) return;
  draft.setMessage((value) => (value ? `${value} ${text}` : text));
  setTimeout(() => focusAtEnd(textarea), 0);
}

function submissionState(source: ComposerSource) {
  if (source.isSubmitting) return 'submitting';
  return source.isStreaming ? 'streaming' : 'idle';
}

/** Voice input marks a message until the user clears it. */
function useVoiceInput(message: string) {
  const voiceInput = useRef(false);
  useEffect(() => {
    if (!message) voiceInput.current = false;
  }, [message]);
  return voiceInput;
}

/**
 * The composer's shared state: the message and its images, whether it can
 * be sent, and files dropped on or pasted into `container`.
 */
export function useComposerState(
  source: ComposerSource,
  container: RefObject<HTMLElement | null>,
): ComposerScope {
  const images = usePendingImages();
  const attachImages = useImageSelection(images);
  const voiceInput = useVoiceInput(source.draft.message);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const transfer = useComposerFileDrop(container, source, attachImages);
  const setFocused = useComposerImagePaste(container, source, attachImages);
  return {
    ...source,
    state: submissionState(source),
    canSend: canSubmit(source, images, source.draft.message),
    submit: createSubmit(source, images, voiceInput),
    images,
    attachImages,
    textarea,
    dictate: (text) => {
      appendTranscript(source.draft, textarea, text);
      voiceInput.current = true;
    },
    dragging: transfer.isDragging,
    setFocused,
    animateHeight: useComposerHeightAnimation(true),
  };
}
