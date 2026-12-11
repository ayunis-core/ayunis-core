import type { OnboardingStage } from '@/shared/api/schemas';
import type { ChatOnboardingHint } from '@/conversation/shared/config/chat-config.ts';
import type {
  NewChatModel,
  NewChatSelection,
} from '@/conversation/widgets/composer/index.ts';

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
  { stage, modelId }: ChatOnboardingHint,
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
