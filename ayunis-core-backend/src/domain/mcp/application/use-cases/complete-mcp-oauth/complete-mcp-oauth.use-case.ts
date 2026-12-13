import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedMcpError } from 'src/domain/mcp/application/mcp.errors';
import { McpOAuthAuthorizationService } from 'src/domain/mcp/application/services/mcp-oauth-authorization.service';
import { CompleteMcpOAuthCommand } from './complete-mcp-oauth.command';

@Injectable()
export class CompleteMcpOAuthUseCase {
  private readonly logger = new Logger(CompleteMcpOAuthUseCase.name);

  constructor(
    private readonly oauthAuthorization: McpOAuthAuthorizationService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedMcpError)
  async execute(
    command: CompleteMcpOAuthCommand,
  ): Promise<{ integrationId: UUID }> {
    this.logger.log('execute');
    return this.oauthAuthorization.complete(command);
  }
}
