import { Inject, Injectable, Logger } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { settableFeaturesConfig } from 'src/config/features.config';
import {
  FeatureFlagSetByServerConfigError,
  UnexpectedFeatureFlagsError,
} from 'src/iam/feature-flags/application/feature-flags.errors';
import { FeatureFlagSettingsRepository } from 'src/iam/feature-flags/application/ports/feature-flag-settings.repository';
import { SetPlatformFeatureFlagCommand } from './set-platform-feature-flag.command';

/** Applies from the next request on to every org without its own setting. */
@Injectable()
export class SetPlatformFeatureFlagUseCase {
  private readonly logger = new Logger(SetPlatformFeatureFlagUseCase.name);

  constructor(
    private readonly repository: FeatureFlagSettingsRepository,
    @Inject(settableFeaturesConfig.KEY)
    private readonly config: ConfigType<typeof settableFeaturesConfig>,
  ) {}

  @HandleUnexpectedErrors(UnexpectedFeatureFlagsError)
  async execute(command: SetPlatformFeatureFlagCommand): Promise<void> {
    this.logger.log(
      { flag: command.flag, enabled: command.enabled },
      'Setting a platform feature flag',
    );
    if (this.config[command.flag].server !== null) {
      throw new FeatureFlagSetByServerConfigError(command.flag);
    }
    await this.repository.setPlatform(command.flag, command.enabled);
  }
}
