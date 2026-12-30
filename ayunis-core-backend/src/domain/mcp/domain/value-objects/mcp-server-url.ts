import { InvalidServerUrlError } from 'src/domain/mcp/domain/mcp.errors';

export function isValidMcpServerUrl(serverUrl: string): boolean {
  try {
    return ['http:', 'https:'].includes(new URL(serverUrl).protocol);
  } catch {
    return false;
  }
}

export function assertValidMcpServerUrl(serverUrl: string): void {
  if (!isValidMcpServerUrl(serverUrl)) {
    throw new InvalidServerUrlError(serverUrl);
  }
}
