import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedEnvironmentError } from 'src/domain/environments/application/environments.errors';
import { AccessibleEnvironmentsService } from 'src/domain/environments/application/services/accessible-environments.service';
import { EnvironmentLinksRegistry } from 'src/domain/environments/application/services/environment-links.registry';
import { GetEnvironmentAvailabilityQuery } from './get-environment-availability.query';
import type { EnvironmentAvailability } from './get-environment-availability.result';

/**
 * Whether the signed-in user may use an environment now, and whether it is
 * online. Telling `disabled` apart lets callers behave as if environments
 * didn't exist while the feature is off.
 */
@Injectable()
export class GetEnvironmentAvailabilityUseCase {
  private readonly logger = new Logger(GetEnvironmentAvailabilityUseCase.name);

  constructor(
    private readonly accessibleEnvironments: AccessibleEnvironmentsService,
    private readonly links: EnvironmentLinksRegistry,
  ) {}

  @HandleUnexpectedErrors(UnexpectedEnvironmentError)
  async execute(
    query: GetEnvironmentAvailabilityQuery,
  ): Promise<EnvironmentAvailability> {
    const { environmentId } = query;
    this.logger.log({ environmentId }, 'Getting environment availability');
    if (!(await this.accessibleEnvironments.isEnabled())) {
      return { status: 'disabled' };
    }
    const environment = await this.accessibleEnvironments.find(environmentId);
    if (!environment) return { status: 'not_accessible' };
    return this.links.isOnline(environmentId)
      ? { status: 'online', environment }
      : { status: 'offline', environment };
  }
}
