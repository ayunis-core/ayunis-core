import type {
  ModelProviderInfoResponseDtoProvider,
  OnboardingStage,
} from '@ayunis/api-client/schemas';

export interface NewChatOnboardingHint {
  readonly stage: OnboardingStage;
  /** The model a profile chat runs on; without it the stage offers no chat. */
  readonly modelId: string | null;
}

export interface NewChatWelcomeVideo {
  readonly src: string;
  readonly captions?: {
    readonly src: string;
    readonly srcLang: string;
    readonly label: string;
  };
  /** Called once the user moves on from the video, by starting or skipping. */
  readonly onSeen: () => void;
}

/** A language model the admin can make available in the org setup. */
export interface NewChatSetupModel {
  /** The catalog model's id. */
  readonly id: string;
  readonly name: string;
  readonly provider: ModelProviderInfoResponseDtoProvider;
  readonly enabled: boolean;
  /** The organization's default model, which cannot be switched off. */
  readonly locked: boolean;
}

/**
 * The setup an admin of a new organization goes through before the video:
 * which models are available, and whether they get memory.
 */
export interface NewChatOrgSetup {
  /** `null` while the models are loading. */
  readonly models: readonly NewChatSetupModel[] | null;
  /** Makes exactly these models available; rejects when that fails. */
  readonly saveModels: (modelIds: readonly string[]) => Promise<void>;
  /** Applies the memory answer to every model and finishes the setup; rejects when that fails. */
  readonly complete: (memoryEnabled: boolean) => Promise<void>;
}

/** Who the full-screen welcome greets while the hint's stage is `welcome`. */
export interface NewChatWelcome {
  readonly userName: string;
  readonly orgName: string | null;
  readonly video?: NewChatWelcomeVideo;
  readonly orgSetup?: NewChatOrgSetup;
}

export interface NewChatOnboarding {
  /** `null` while the user has no stage to complete. */
  readonly hint: NewChatOnboardingHint | null;
  readonly welcome?: NewChatWelcome;
}
