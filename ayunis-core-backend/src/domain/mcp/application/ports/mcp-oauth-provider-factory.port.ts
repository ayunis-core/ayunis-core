import type { UUID } from 'crypto';
import type { OAuthClientProvider } from '@modelcontextprotocol/client';
import type { SchemaConfiguredMcpIntegration } from 'src/domain/mcp/domain/integrations/schema-configured-mcp-integration.entity';
import type { McpOAuthPendingSession } from 'src/domain/mcp/domain/mcp-oauth-pending-session.entity';
import type { McpOAuthUserToken } from 'src/domain/mcp/domain/mcp-oauth-user-token.entity';
import type {
  DeleteLockedMcpOAuthUserToken,
  SaveLockedMcpOAuthUserToken,
} from 'src/domain/mcp/application/ports/mcp-oauth-user-token.repository.port';

export interface McpOAuthProviderContext {
  integration: SchemaConfiguredMcpIntegration;
  userId: UUID;
  orgId: UUID;
  state?: string;
  pendingSession?: McpOAuthPendingSession;
  lockedToken?: McpOAuthUserToken | null;
  saveLockedToken?: SaveLockedMcpOAuthUserToken;
  deleteLockedToken?: DeleteLockedMcpOAuthUserToken;
}

export interface McpOAuthProvider extends OAuthClientProvider {
  getAuthorizationUrl(): URL | undefined;
}

export abstract class McpOAuthProviderFactoryPort {
  abstract create(context: McpOAuthProviderContext): McpOAuthProvider;
}
