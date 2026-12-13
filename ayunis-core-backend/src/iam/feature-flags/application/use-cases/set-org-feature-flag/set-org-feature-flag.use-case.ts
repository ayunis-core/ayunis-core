import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import {
  FeatureFlagOrgNotFoundError,
  UnexpectedFeatureFlagsError,
} from 'src/iam/feature-flags/application/feature-flags.errors';
import { FeatureFlagSettingsRepository } from 'src/iam/feature-flags/application/ports/feature-flag-settings.repository.port';
import { ServerConfigLockService } from 'src/iam/feature-flags/application/services/server-config-lock.service';
import { SetOrgFeatureFlagCommand } from './set-org-feature-flag.command';

/** Applies to the org from its next request on. */
@Injectable()
export class SetOrgFeatureFlagUseCase {
  private readonly logger = new Logger(SetOrgFeatureFlagUseCase.name);

  constructor(
    private readonly repository: FeatureFlagSettingsRepository,
    private readonly serverConfigLock: ServerConfigLockService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedFeatureFlagsError)
  async execute(command: SetOrgFeatureFlagCommand): Promise<void> {
    const { orgId, flag, enabled } = command;
    this.logger.log({ orgId, flag, enabled }, 'Setting an org feature flag');
    this.serverConfigLock.assertNotLocked(flag);
    if (!(await this.repository.setOrg(orgId, flag, enabled))) {
      throw new FeatureFlagOrgNotFoundError(orgId);
    }
  }
}
