import { createContext, useContext, type RefObject } from 'react';
import type { SendMessageInput, useChatDraft } from '#/engine/index.ts';
import type { usePendingImages } from '#/features/attachments/index.ts';
import type {
  ChatInputSubmissionState,
  ComposerFeatures,
} from '#/widgets/composer/index.ts';

/** What the composer of a new chat or of an existing chat works with. */
export interface ComposerSource {
  readonly features: ComposerFeatures;
  /** The draft's chat; the caret moves to the draft's end when it changes. */
  readonly draftId: string;
  readonly draft: ReturnType<typeof useChatDraft>;
  /** The chat's prompts, recalled with the arrow keys. */
  readonly sentPrompts: readonly string[];
  /** A skill the message runs with; with one, a message needs no text. */
  readonly skillId?: string;
  readonly isStreaming: boolean;
  readonly isSubmitting: boolean;
  readonly isCheckingForRun: boolean;
  readonly onSend: (input: SendMessageInput, accepted: () => void) => void;
  readonly onStop?: () => void;
}

/** The composer's state that its parts share. */
export interface ComposerScope extends ComposerSource {
  readonly state: ChatInputSubmissionState;
  readonly canSend: boolean;
  readonly submit: (text?: string) => void;
  readonly images: ReturnType<typeof usePendingImages>;
  readonly attachImages: (files: File[]) => void;
  readonly textarea: RefObject<HTMLTextAreaElement | null>;
  /** Adds dictated text to the message, which then counts as voice input. */
  readonly dictate: (text: string) => void;
  readonly dragging: boolean;
  readonly setFocused: (focused: boolean) => void;
  readonly animateHeight: boolean;
}

export const ComposerScopeContext = createContext<ComposerScope | null>(null);

export function useComposerScope(): ComposerScope {
  const scope = useContext(ComposerScopeContext);
  if (!scope) throw new Error('Render the composer parts inside Composer.Root');
  return scope;
}

export type ComposerStatus = ChatInputSubmissionState;

/**
 * Whether the composer is sending: `submitting` its message, `streaming` the
 * answer, or `idle`; the root's `data-state`.
 */
export function useComposerStatus(): ComposerStatus {
  return useComposerScope().state;
}
