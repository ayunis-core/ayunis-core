import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { settableFeaturesConfig } from 'src/config/features.config';
import { FeatureFlagSetByServerConfigError } from 'src/iam/feature-flags/application/feature-flags.errors';
import type { SettableFeatureFlag } from 'src/iam/feature-flags/domain/settable-feature-flag';

@Injectable()
export class ServerConfigLockService {
  constructor(
    @Inject(settableFeaturesConfig.KEY)
    private readonly config: ConfigType<typeof settableFeaturesConfig>,
  ) {}

  assertNotLocked(flag: SettableFeatureFlag): void {
    if (this.config[flag].server !== null) {
      throw new FeatureFlagSetByServerConfigError(flag);
    }
  }
}
