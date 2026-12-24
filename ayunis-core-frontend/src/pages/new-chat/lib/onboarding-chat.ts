import type { OnboardingStage } from '@ayunis/api-client/schemas';
import type { NewChatModel, NewChatSelection } from '@ayunis/chat/ui';
import type { NewChatOnboardingHint } from '@/pages/new-chat/model/new-chat-onboarding';

export interface OnboardingChat {
  readonly stage: OnboardingStage;
  readonly model: NewChatModel;
  readonly isAnonymous: boolean;
}

/**
 * A welcome or profile chat writes memory, which an anonymous chat or a model
 * without memory access doesn't have, so it ignores the composer's choices.
 */
export function writesProfile(stage: OnboardingStage): boolean {
  return stage === 'welcome' || stage === 'profile';
}

/** The chat the onboarding starts, or null when none applies. */
export function onboardingChat(
  { stage, modelId }: NewChatOnboardingHint,
  composer: Pick<NewChatSelection, 'model' | 'isAnonymous'>,
): OnboardingChat | null {
  if (writesProfile(stage)) {
    return modelId ? { stage, model: { modelId }, isAnonymous: false } : null;
  }
  if (stage === 'first_skill' && composer.model) {
    return { stage, model: composer.model, isAnonymous: composer.isAnonymous };
  }
  return null;
}
