import type { ComponentProps } from 'react';
import type { OnboardingStage } from '@ayunis/api-client/schemas';
import type { OnboardingCurtain } from '@ayunis/chat/pieces';

export type NewChatWelcome = NonNullable<
  ComponentProps<typeof OnboardingCurtain>['welcome']
>;

export type NewChatOrgSetup = NonNullable<NewChatWelcome['orgSetup']>;

export interface NewChatOnboardingHint {
  readonly stage: OnboardingStage;
  /** The model a profile chat runs on; without it the stage offers no chat. */
  readonly modelId: string | null;
}

export interface NewChatOnboarding {
  /** `null` while the user has no stage to complete. */
  readonly hint: NewChatOnboardingHint | null;
  readonly welcome?: NewChatWelcome;
}
