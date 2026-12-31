import { Injectable } from '@nestjs/common';
import type { UUID } from 'crypto';
import { FeatureFlag } from 'src/config/feature-flag';
import type { PermittedLanguageModel } from 'src/domain/models/domain/permitted-model.entity';
import type { RunProfileInput } from 'src/domain/runs/application/models/run-profiles/run-profile-input.model';
import {
  personalContextFor,
  type PersonalContextAccess,
} from 'src/domain/runs/domain/personal-context';
import { ResolveFeatureFlagsQuery } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.query';
import { ResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.use-case';

/**
 * The one gate for personal context. Runs resolve it afresh, so a changed
 * grant applies from the next message.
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
    const { isAnonymous, permit } = params;
    return personalContextFor({
      isAnonymous,
      // Anonymous runs get nothing either way, so they skip the lookup.
      featureEnabled: !isAnonymous && (await this.isEnabled(params.orgId)),
      profileId: params.profile.id,
      permit,
    });
  }

  private async isEnabled(orgId: UUID): Promise<boolean> {
    const flags = await this.resolveFeatureFlagsUseCase.execute(
      new ResolveFeatureFlagsQuery(orgId),
    );
    return flags[FeatureFlag.Memory].enabled;
  }
}
