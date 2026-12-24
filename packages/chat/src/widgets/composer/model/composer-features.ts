import type {
  ModelModeResolutionResponseDto,
  PermittedLanguageModelResponseDto,
} from '@ayunis/api-client/schemas';
import type { ChatSourceAttachment } from '#/features/attachments/index.ts';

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
}

/** What the conversation or new-chat composer resolved from the shared data. */
export interface ComposerFeatures {
  readonly model: ComposerModelControl;
  readonly anonymous: ComposerAnonymousControl;
  readonly sources: readonly ChatSourceAttachment[];
  readonly removeSource: (sourceId: string) => void;
  /** Absent while documents cannot be attached, e.g. without an embedding model. */
  readonly uploadFiles?: (files: File[]) => void;
  readonly imageAttachments: boolean;
  readonly voice: boolean;
  readonly sendDisabled: boolean;
}
