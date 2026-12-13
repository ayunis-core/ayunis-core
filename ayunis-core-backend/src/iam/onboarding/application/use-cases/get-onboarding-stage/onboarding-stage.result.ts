import type { UUID } from 'crypto';
import type { OnboardingStage } from 'src/iam/onboarding/domain/value-objects/onboarding-stage.enum';

export interface OnboardingStageResult {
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
