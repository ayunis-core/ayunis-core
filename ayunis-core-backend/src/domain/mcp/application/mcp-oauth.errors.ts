import type { ErrorMetadata } from 'src/common/errors/base.error';
import type { McpOAuthRequestStage } from 'src/domain/mcp/application/util/mcp-oauth-response-observer.util';
import { McpError, McpErrorCode } from 'src/domain/mcp/domain/mcp.errors';

export type McpOAuthStage = 'discovery' | 'authorization' | 'token exchange';

function serverOrigin(serverUrl: string): string {
  try {
    return new URL(serverUrl).origin;
  } catch {
    return serverUrl;
  }
}

/**
 * Transport failure while talking to an MCP server or its authorization
 * server during a per-user OAuth flow (AYC-1234). The message is shown to
 * the user, so it carries only the configured server origin: discovery and
 * token endpoints live on other hosts and may embed secrets in their paths.
 */
export class McpOAuthServerUnreachableError extends McpError {
  constructor(
    serverUrl: string,
    stage: McpOAuthStage,
    cause?: unknown,
    metadata?: ErrorMetadata,
  ) {
    super(
      `The MCP server at ${serverOrigin(serverUrl)} could not be reached ` +
        `during OAuth ${stage}. Please verify the server is running and ` +
        `accessible, then try again.`,
      McpErrorCode.MCP_OAUTH_SERVER_UNREACHABLE,
      502,
      metadata,
    );
    if (cause !== undefined) {
      this.cause = cause;
    }
  }
}

/**
 * An OAuth endpoint answered with something other than JSON — typically an
 * HTML login, proxy or error page (AYC-1155). Like the unreachable error, the
 * user-facing message names only the configured server origin.
 */
export class McpOAuthInvalidResponseError extends McpError {
  constructor(
    serverUrl: string,
    stage: McpOAuthRequestStage,
    cause?: unknown,
    metadata?: ErrorMetadata,
  ) {
    super(
      `OAuth ${stage} for the MCP server at ${serverOrigin(serverUrl)} ` +
        `returned a response that is not valid JSON. The OAuth endpoint is ` +
        `likely misconfigured or served a login or error page. Please verify ` +
        `the server's OAuth configuration, then try again.`,
      McpErrorCode.MCP_OAUTH_INVALID_RESPONSE,
      502,
      metadata,
    );
    if (cause !== undefined) {
      this.cause = cause;
    }
  }
}

/**
 * The server answers, but publishes no RFC 9728 protected-resource metadata,
 * so it cannot be used with OAuth as configured (AYC-1965). A configuration
 * problem on the integration, not an outage: 4xx keeps it out of AppSignal.
 */
export class McpOAuthMetadataMissingError extends McpError {
  constructor(serverUrl: string, metadata?: ErrorMetadata) {
    super(
      `The MCP server at ${serverOrigin(serverUrl)} does not publish OAuth ` +
        `protected-resource metadata, so it cannot be connected with OAuth. ` +
        `Please verify the server URL and its OAuth support.`,
      McpErrorCode.MCP_OAUTH_METADATA_MISSING,
      400,
      metadata,
    );
  }
}
