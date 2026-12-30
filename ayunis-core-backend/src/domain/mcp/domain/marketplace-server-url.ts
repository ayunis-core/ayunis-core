import {
  McpMissingRequiredConfigError,
  McpValidationFailedError,
} from 'src/domain/mcp/domain/mcp.errors';
import { assertValidMcpServerUrl } from 'src/domain/mcp/domain/value-objects/mcp-server-url';

/**
 * The server URL a marketplace entry is installed with: entered by the
 * organization where the entry asks for it, otherwise fixed by the marketplace.
 * `null` when the entry fixes a URL but has none.
 */
export function marketplaceInstallServerUrl(
  entry: {
    identifier: string;
    name: string;
    serverUrl: string | null;
    customerProvidesServerUrl: boolean;
  },
  requestedServerUrl: string | undefined,
): string | null {
  if (!entry.customerProvidesServerUrl) {
    if (requestedServerUrl !== undefined) {
      throw marketplaceServerUrlFixedError(entry.identifier, entry.name);
    }
    return entry.serverUrl;
  }
  const serverUrl = requestedServerUrl?.trim();
  if (!serverUrl) throw new McpMissingRequiredConfigError(['serverUrl']);
  assertValidMcpServerUrl(serverUrl);
  return serverUrl;
}

export function marketplaceServerUrlFixedError(
  id: string,
  name: string,
): McpValidationFailedError {
  return new McpValidationFailedError(
    id,
    name,
    'The server URL is fixed by the marketplace.',
    'serverUrl',
  );
}
