import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedEnvironmentError } from 'src/domain/environments/application/environments.errors';
import { AccessibleEnvironmentsService } from 'src/domain/environments/application/services/accessible-environments.service';
import { EnvironmentLinksRegistry } from 'src/domain/environments/application/services/environment-links.registry';
import { GetEnvironmentToolsQuery } from './get-environment-tools.query';
import type { GetEnvironmentToolsResult } from './get-environment-tools.result';

/**
 * The tools of an environment the signed-in user may use, as its runner
 * lists them over MCP once per session. Access is checked on every call.
 */
@Injectable()
export class GetEnvironmentToolsUseCase {
  private readonly logger = new Logger(GetEnvironmentToolsUseCase.name);

  constructor(
    private readonly accessibleEnvironments: AccessibleEnvironmentsService,
    private readonly links: EnvironmentLinksRegistry,
  ) {}

  @HandleUnexpectedErrors(UnexpectedEnvironmentError)
  async execute(
    query: GetEnvironmentToolsQuery,
  ): Promise<GetEnvironmentToolsResult> {
    const { environmentId } = query;
    this.logger.log({ environmentId }, 'Getting the tools of an environment');
    const environment = await this.accessibleEnvironments.find(environmentId);
    if (!environment) return { status: 'not_accessible' };
    const tools = await this.links
      .listTools(environmentId)
      .catch((error: unknown) => {
        this.logger.warn(
          { environmentId, error: (error as Error).message },
          'The environment did not list its tools',
        );
        return null;
      });
    return tools
      ? { status: 'online', environment, tools }
      : { status: 'offline', environment };
  }
}
