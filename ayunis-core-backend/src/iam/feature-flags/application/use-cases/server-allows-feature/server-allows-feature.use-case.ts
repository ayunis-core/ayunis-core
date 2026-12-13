import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { settableFeaturesConfig } from 'src/config/features.config';
import type { SettableFeatureFlag } from 'src/iam/feature-flags/domain/settable-feature-flag';

/**
 * For places that serve no known org: the flag is allowed unless server
 * config switches it off, since some org may have it on.
 */
@Injectable()
export class ServerAllowsFeatureUseCase {
  constructor(
    @Inject(settableFeaturesConfig.KEY)
    private readonly config: ConfigType<typeof settableFeaturesConfig>,
  ) {}

  execute(flag: SettableFeatureFlag): boolean {
    return this.config[flag].server !== false;
  }
}
