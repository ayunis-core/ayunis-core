import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { featuresConfig, type FeatureFlag } from 'src/config/features.config';
import { UnexpectedFeatureFlagsError } from 'src/iam/feature-flags/application/feature-flags.errors';
import { ResolveFeatureFlagsQuery } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.query';
import { ResolveFeatureFlagsUseCase } from 'src/iam/feature-flags/application/use-cases/resolve-feature-flags/resolve-feature-flags.use-case';
import {
  SETTABLE_FEATURE_FLAGS,
  type SettableFeatureFlag,
} from 'src/iam/feature-flags/domain/settable-feature-flag';
import { GetFeatureTogglesQuery } from './get-feature-toggles.query';

export type FeatureToggles = Record<FeatureFlag, boolean>;

/** Every flag for an org: settable flags as resolved for it, the rest from server config. */
@Injectable()
export class GetFeatureTogglesUseCase {
  constructor(
    private readonly resolveFeatureFlagsUseCase: ResolveFeatureFlagsUseCase,
    @Inject(featuresConfig.KEY)
    private readonly features: ConfigType<typeof featuresConfig>,
  ) {}

  @HandleUnexpectedErrors(UnexpectedFeatureFlagsError)
  async execute(
    query: GetFeatureTogglesQuery = new GetFeatureTogglesQuery(),
  ): Promise<FeatureToggles> {
    const resolved = await this.resolveFeatureFlagsUseCase.execute(
      new ResolveFeatureFlagsQuery(query.orgId),
    );
    const settable = Object.fromEntries(
      SETTABLE_FEATURE_FLAGS.map((flag) => [flag, resolved[flag].enabled]),
    ) as Record<SettableFeatureFlag, boolean>;
    return { ...this.features, ...settable };
  }
}
