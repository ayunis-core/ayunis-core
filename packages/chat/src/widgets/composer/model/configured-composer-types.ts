import type {
  ModelModeResolutionResponseDto,
  PermittedLanguageModelResponseDto,
} from '@ayunis/api-client/schemas';
import type { ChatSourceAttachment } from '#/features/attachments/index.ts';
import type { useChatDraft } from '#/shared/lib/use-chat-draft.ts';
import type { ChatConfig } from '#/shared/config/chat-config.ts';
import type { SendMessageInput } from '#/shared/lib/use-chat-run-lifecycle.ts';

export type ComposerConfig = Pick<
  ChatConfig,
  | 'acquireMicrophone'
  | 'layout'
  | 'skills'
  | 'knowledgeBases'
  | 'integrations'
  | 'tourTargets'
>;

export interface ComposerModelControl {
  readonly models: PermittedLanguageModelResponseDto[];
  readonly resolutions: ModelModeResolutionResponseDto[];
  readonly value: string | undefined;
  readonly placeholder: string;
  readonly disabled: boolean;
  /** The selection is fixed, as in an existing chat; the selector says why. */
  readonly locked: boolean;
  readonly onChange: (value: string) => void;
}

export interface ComposerAnonymousControl {
  readonly isAnonymous: boolean;
  readonly isEnforced?: boolean;
  readonly disabled?: boolean;
  readonly onChange?: (isAnonymous: boolean) => void;
  readonly hints?: ComposerAnonymousHints;
}

export interface ComposerAnonymousHints {
  readonly enabled: string;
  readonly disabled: string;
}

/** What the conversation or new-chat composer resolved from the shared data. */
export interface ComposerFeatures {
  readonly model: ComposerModelControl;
  readonly hideModel?: boolean;
  readonly anonymous: ComposerAnonymousControl;
  readonly sources: readonly ChatSourceAttachment[];
  readonly removeSource: (sourceId: string) => void;
  /** Absent while documents cannot be attached, e.g. without an embedding model. */
  readonly uploadFiles?: (files: File[]) => void;
  readonly imageAttachments: boolean;
  readonly voice: boolean;
  readonly sendDisabled: boolean;
}

export interface ConfiguredComposerRef {
  readonly getImageNames: () => string[];
  readonly setMessage: (message: string) => void;
  readonly sendMessage: (message: string) => void;
  readonly restoreFailedSubmission: (text: string, files: File[]) => boolean;
}

export interface ConfiguredComposerProps {
  readonly config: ComposerConfig;
  readonly features: ComposerFeatures;
  readonly threadId: string;
  readonly isSubmitting?: boolean;
  readonly sentPrompts?: readonly string[];
  readonly placeholder?: string;
  readonly autoFocus?: boolean;
  readonly draft: ReturnType<typeof useChatDraft>;
  readonly isStreaming: boolean;
  readonly isCheckingForRun: boolean;
  readonly onSend: (input: SendMessageInput, accepted: () => void) => void;
  readonly onStop?: () => void;
}
