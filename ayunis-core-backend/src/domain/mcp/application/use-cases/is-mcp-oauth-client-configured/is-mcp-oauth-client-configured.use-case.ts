import { Injectable } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedMcpError } from 'src/domain/mcp/application/mcp.errors';
import { McpOAuthClientConfigurationService } from 'src/domain/mcp/application/services/mcp-oauth-client-configuration.service';
import { IsMcpOAuthClientConfiguredQuery } from './is-mcp-oauth-client-configured.query';

@Injectable()
export class IsMcpOAuthClientConfiguredUseCase {
  constructor(
    private readonly oauthClientConfiguration: McpOAuthClientConfigurationService,
  ) {}

  @HandleUnexpectedErrors(UnexpectedMcpError)
  async execute(query: IsMcpOAuthClientConfiguredQuery): Promise<boolean> {
    return this.oauthClientConfiguration.isStaticClientConfigured(
      query.integration,
    );
  }
}
