import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { FeatureFlag } from 'src/config/feature-flag';
import {
  isMemoryAvailable,
  type PermittedLanguageModel,
} from 'src/domain/models/domain/permitted-model.entity';
import type { RunProfileInput } from 'src/domain/runs/application/models/run-profiles/run-profile-input.model';
import { ResolveFeatureFlagsQuery } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.query';
import { ResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.use-case';

/** What a run may know about its user from outside the current chat. */
export interface PersonalContextAccess {
  readonly memory: boolean;
  /** The user's earlier chats: `chat_list`, `chat_grep` and `chat_read`. */
  readonly chatHistory: boolean;
}

/**
 * The one gate for personal context. Anonymous runs never get it
 * (anonymization does not cover the system prompt, and stored memory would
 * hold `{{pii:…}}` placeholders that mean nothing outside the thread), nor
 * runs while the run's org has the feature off, and each part only when the
 * effective grant of the run's model allows it. Memory is for chat runs only.
 * Chat history needs no profile check: only profiles whose surface lists
 * `chatHistory` in `SURFACE_REGISTRY` carry the capability, and they see all
 * of the user's chats whichever surface started them. Memory follows `isMemoryAvailable`,
 * which the onboarding stage also uses, so its hint and the run cannot
 * disagree. Runs resolve it afresh, so a changed grant applies from the next
 * message.
 */
@Injectable()
export class PersonalContextAccessService {
  constructor(
    private readonly resolveFeatureFlagsUseCase: ResolveFeatureFlagsUseCase,
  ) {}

  async resolve(params: {
    profile: RunProfileInput;
    orgId: UUID;
    isAnonymous: boolean;
    permit: PermittedLanguageModel;
  }): Promise<PersonalContextAccess> {
    const eligible =
      !params.isAnonymous && (await this.isEnabled(params.orgId));
    return {
      memory:
        eligible &&
        params.profile.id === 'chat' &&
        isMemoryAvailable(params.permit),
      chatHistory: eligible && params.permit.chatHistoryAccess,
    };
  }

  private async isEnabled(orgId: UUID): Promise<boolean> {
    const flags = await this.resolveFeatureFlagsUseCase.execute(
      new ResolveFeatureFlagsQuery(orgId),
    );
    return flags[FeatureFlag.Memory].enabled;
  }
}
