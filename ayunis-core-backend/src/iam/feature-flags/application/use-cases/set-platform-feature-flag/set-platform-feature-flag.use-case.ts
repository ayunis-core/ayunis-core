import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedFeatureFlagsError } from 'src/iam/feature-flags/application/feature-flags.errors';
import { FeatureFlagSettingsRepository } from 'src/iam/feature-flags/application/ports/feature-flag-settings.repository.port';
import { ServerConfigLockService } from 'src/iam/feature-flags/application/services/server-config-lock.service';
import { SetPlatformFeatureFlagCommand } from './set-platform-feature-flag.command';

/** Applies from the next request on to every org without its own setting. */
@Injectable()
export class SetPlatformFeatureFlagUseCase {
  private readonly logger = new Logger(SetPlatformFeatureFlagUseCase.name);

  constructor(
    private readonly repository: FeatureFlagSettingsRepository,
    private readonly serverConfigLock: ServerConfigLockService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedFeatureFlagsError)
  async execute(command: SetPlatformFeatureFlagCommand): Promise<void> {
    this.logger.log(
      { flag: command.flag, enabled: command.enabled },
      'Setting a platform feature flag',
    );
    this.serverConfigLock.assertNotLocked(command.flag);
    await this.repository.setPlatform(command.flag, command.enabled);
  }
}
