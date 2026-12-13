import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedMcpError } from 'src/domain/mcp/application/mcp.errors';
import { McpOAuthAuthorizationService } from 'src/domain/mcp/application/services/mcp-oauth-authorization.service';
import { DisconnectMcpOAuthCommand } from './disconnect-mcp-oauth.command';

@Injectable()
export class DisconnectMcpOAuthUseCase {
  private readonly logger = new Logger(DisconnectMcpOAuthUseCase.name);

  constructor(
    private readonly oauthAuthorization: McpOAuthAuthorizationService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedMcpError)
  async execute(command: DisconnectMcpOAuthCommand): Promise<void> {
    this.logger.log({ integrationId: command.integrationId }, 'execute');
    await this.oauthAuthorization.disconnect(command.integrationId);
  }
}
