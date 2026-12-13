import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedMcpError } from 'src/domain/mcp/application/mcp.errors';
import { McpOAuthAuthorizationService } from 'src/domain/mcp/application/services/mcp-oauth-authorization.service';
import { AuthorizeMcpOAuthCommand } from './authorize-mcp-oauth.command';

@Injectable()
export class AuthorizeMcpOAuthUseCase {
  private readonly logger = new Logger(AuthorizeMcpOAuthUseCase.name);

  constructor(
    private readonly oauthAuthorization: McpOAuthAuthorizationService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedMcpError)
  async execute(
    command: AuthorizeMcpOAuthCommand,
  ): Promise<{ authorizationUrl: string }> {
    this.logger.log({ integrationId: command.integrationId }, 'execute');
    return this.oauthAuthorization.authorize(command.integrationId);
  }
}
