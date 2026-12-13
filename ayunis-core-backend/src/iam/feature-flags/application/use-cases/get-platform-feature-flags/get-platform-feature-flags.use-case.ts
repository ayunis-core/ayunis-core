import { Inject, Injectable, Logger } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { settableFeaturesConfig } from 'src/config/features.config';
import { UnexpectedFeatureFlagsError } from 'src/iam/feature-flags/application/feature-flags.errors';
import { FeatureFlagSettingsRepository } from 'src/iam/feature-flags/application/ports/feature-flag-settings.repository.port';
import { resolveFeatureFlag } from 'src/iam/feature-flags/domain/feature-flag-resolution';
import type { PlatformFeatureFlagState } from 'src/iam/feature-flags/domain/platform-feature-flag-state';
import { SETTABLE_FEATURE_FLAGS } from 'src/iam/feature-flags/domain/settable-feature-flag';

@Injectable()
export class GetPlatformFeatureFlagsUseCase {
  private readonly logger = new Logger(GetPlatformFeatureFlagsUseCase.name);

  constructor(
    private readonly repository: FeatureFlagSettingsRepository,
    @Inject(settableFeaturesConfig.KEY)
    private readonly config: ConfigType<typeof settableFeaturesConfig>,
  ) {}

  @HandleUnexpectedErrors(UnexpectedFeatureFlagsError)
  async execute(): Promise<PlatformFeatureFlagState[]> {
    this.logger.log('Getting the platform feature flags');
    const platformSettings = await this.repository.findPlatform();
    return SETTABLE_FEATURE_FLAGS.map((flag) => {
      const { server, builtInDefault } = this.config[flag];
      const platform = platformSettings[flag] ?? null;
      return {
        flag,
        server,
        platform,
        ...resolveFeatureFlag({ server, org: null, platform, builtInDefault }),
      };
    });
  }
}
