import { Injectable } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedEnvironmentError } from 'src/domain/environments/application/environments.errors';
import type { EnvironmentWithStatus } from 'src/domain/environments/application/models/environment-with-status.model';
import { AccessibleEnvironmentsService } from 'src/domain/environments/application/services/accessible-environments.service';
import { EnvironmentLinksRegistry } from 'src/domain/environments/application/services/environment-links.registry';

/**
 * The environments the signed-in user may use (`AccessibleEnvironmentsService`),
 * with whether each is online now.
 */
@Injectable()
export class ListAccessibleEnvironmentsUseCase {
  constructor(
    private readonly accessibleEnvironments: AccessibleEnvironmentsService,
    private readonly links: EnvironmentLinksRegistry,
  ) {}

  @HandleUnexpectedErrors(UnexpectedEnvironmentError)
  async execute(): Promise<EnvironmentWithStatus[]> {
    const environments = await this.accessibleEnvironments.list();
    return environments.map((environment) => ({
      environment,
      online: this.links.isOnline(environment.id),
    }));
  }
}
