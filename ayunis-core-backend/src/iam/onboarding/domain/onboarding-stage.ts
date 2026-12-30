import type { UUID } from 'crypto';
import { UserRole } from 'src/common/context/role.object';
import { OnboardingStage } from './value-objects/onboarding-stage.enum';

export interface OnboardingStageDecision {
  stage: OnboardingStage | null;
  /** The permitted model a welcome or profile chat runs on; `null` for every other stage. */
  modelId: UUID | null;
  /** The organization the welcome greets the user from; `null` for every other stage. */
  orgName: string | null;
  /**
   * Whether the welcome starts with the org setup (models, memory): the user
   * is an admin and no admin has finished it yet. `false` for every other stage.
   */
  orgSetup: boolean;
}

export const NO_ONBOARDING_STAGE: OnboardingStageDecision = {
  stage: null,
  modelId: null,
  orgName: null,
  orgSetup: false,
};

/**
 * For a user without a saved profile who has no chat yet. Without a model there
 * is no profile chat, but an admin whose organization is not set up yet is
 * still welcomed: the setup is where models get enabled.
 */
export function decideWelcomeStage(facts: {
  modelId: UUID | null;
  role: UserRole;
  orgName: string;
  orgSetupCompletedAt: Date | null;
}): OnboardingStageDecision {
  const { modelId, orgName } = facts;
  const orgSetup =
    facts.role === UserRole.ADMIN && facts.orgSetupCompletedAt === null;
  if (!modelId && !orgSetup) return NO_ONBOARDING_STAGE;
  return { stage: OnboardingStage.WELCOME, modelId, orgName, orgSetup };
}

/** For a user without a saved profile who already has chats. */
export function decideProfileStage(
  modelId: UUID | null,
): OnboardingStageDecision {
  return modelId
    ? { ...NO_ONBOARDING_STAGE, stage: OnboardingStage.PROFILE, modelId }
    : NO_ONBOARDING_STAGE;
}

/** For a user whose profile is saved. */
export function decideFirstSkillStage(facts: {
  mayCreateSkills: boolean;
  ownsPersonalSkill: boolean;
}): OnboardingStageDecision {
  return facts.mayCreateSkills && !facts.ownsPersonalSkill
    ? { ...NO_ONBOARDING_STAGE, stage: OnboardingStage.FIRST_SKILL }
    : NO_ONBOARDING_STAGE;
}
