import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import {
  featuresConfig,
  type FeaturesConfig,
} from 'src/config/features.config';
import { UnexpectedFeatureFlagsError } from 'src/iam/feature-flags/application/feature-flags.errors';
import { ResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.use-case';
import { SETTABLE_FEATURE_FLAGS } from 'src/iam/feature-flags/domain/settable-feature-flag';

/** Every flag for the org of the request: settable flags as resolved for it, the rest from server config. */
@Injectable()
export class GetFeatureTogglesUseCase {
  constructor(
    private readonly resolveFeatureFlagsUseCase: ResolveFeatureFlagsUseCase,
    @Inject(featuresConfig.KEY)
    private readonly features: ConfigType<typeof featuresConfig>,
  ) {}

  @HandleUnexpectedErrors(UnexpectedFeatureFlagsError)
  async execute(): Promise<FeaturesConfig> {
    const resolved = await this.resolveFeatureFlagsUseCase.execute();
    const toggles: FeaturesConfig = { ...this.features };
    for (const flag of SETTABLE_FEATURE_FLAGS) {
      toggles[flag] = resolved[flag].enabled;
    }
    return toggles;
  }
}
