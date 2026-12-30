import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

export enum McpErrorCode {
  MCP_RUNTIME_CONNECTION_FAILED = 'MCP_RUNTIME_CONNECTION_FAILED',
  MCP_CREDENTIALS_REJECTED = 'MCP_CREDENTIALS_REJECTED',
  MCP_CREDENTIALS_FORBIDDEN = 'MCP_CREDENTIALS_FORBIDDEN',
  MCP_VERIFICATION_TIMEOUT = 'MCP_VERIFICATION_TIMEOUT',
  MCP_VERIFICATION_UNAVAILABLE = 'MCP_VERIFICATION_UNAVAILABLE',
  MCP_VERIFICATION_INVALID_RESPONSE = 'MCP_VERIFICATION_INVALID_RESPONSE',
  MCP_CONFIG_CHANGED = 'MCP_CONFIG_CHANGED',
  MCP_UNAUTHENTICATED = 'MCP_UNAUTHENTICATED',
  INVALID_PREDEFINED_SLUG = 'INVALID_PREDEFINED_SLUG',
  INVALID_SERVER_URL = 'INVALID_SERVER_URL',
  MCP_INTEGRATION_NOT_FOUND = 'MCP_INTEGRATION_NOT_FOUND',
  MCP_INTEGRATION_ACCESS_DENIED = 'MCP_INTEGRATION_ACCESS_DENIED',
  MCP_INTEGRATION_DISABLED = 'MCP_INTEGRATION_DISABLED',
  MCP_CONNECTION_TIMEOUT = 'MCP_CONNECTION_TIMEOUT',
  MCP_CONNECTION_FAILED = 'MCP_CONNECTION_FAILED',
  MCP_OAUTH_SERVER_UNREACHABLE = 'MCP_OAUTH_SERVER_UNREACHABLE',
  MCP_OAUTH_INVALID_RESPONSE = 'MCP_OAUTH_INVALID_RESPONSE',
  MCP_OAUTH_METADATA_MISSING = 'MCP_OAUTH_METADATA_MISSING',
  MCP_TOOL_TIMEOUT = 'MCP_TOOL_TIMEOUT',
  MCP_AUTHENTICATION_FAILED = 'MCP_AUTHENTICATION_FAILED',
  MCP_VALIDATION_FAILED = 'MCP_VALIDATION_FAILED',
  MCP_TOOL_EXECUTION_FAILED = 'MCP_TOOL_EXECUTION_FAILED',
  MCP_RESOURCE_RETRIEVAL_FAILED = 'MCP_RESOURCE_RETRIEVAL_FAILED',
  UNEXPECTED_MCP_ERROR = 'UNEXPECTED_MCP_ERROR',
  MCP_AUTH_NOT_IMPLEMENTED = 'MCP_AUTH_NOT_IMPLEMENTED',
  DUPLICATE_MCP_INTEGRATION = 'DUPLICATE_MCP_INTEGRATION',
  MCP_MISSING_REQUIRED_CONFIG = 'MCP_MISSING_REQUIRED_CONFIG',
  MCP_MARKETPLACE_INTEGRATION_NOT_FOUND = 'MCP_MARKETPLACE_INTEGRATION_NOT_FOUND',
  MCP_INTEGRATION_NOT_CONFIGURABLE = 'MCP_INTEGRATION_NOT_CONFIGURABLE',
  MCP_NO_USER_FIELDS = 'MCP_NO_USER_FIELDS',
  MCP_INVALID_CONFIG_KEYS = 'MCP_INVALID_CONFIG_KEYS',
  MCP_USER_AUTHORIZATION_REQUIRED = 'MCP_USER_AUTHORIZATION_REQUIRED',
}

export abstract class McpError extends ApplicationError {
  constructor(
    message: string,
    code: McpErrorCode,
    statusCode: number = 400,
    metadata?: ErrorMetadata,
  ) {
    super(message, code, statusCode, metadata);
  }
}

export class McpValidationFailedError extends McpError {
  constructor(
    integrationId: string,
    integrationName: string,
    reason: string,
    field?: string,
    metadata?: ErrorMetadata,
  ) {
    const fieldMsg = field ? ` Field '${field}' is invalid.` : '';
    super(
      `Validation failed for MCP integration '${integrationName}' (ID: ${integrationId}). ` +
        `${reason}${fieldMsg} Please check the configuration and try again.`,
      McpErrorCode.MCP_VALIDATION_FAILED,
      400,
      metadata,
    );
  }
}

export class McpMissingRequiredConfigError extends McpError {
  constructor(missingFields: string[], metadata?: ErrorMetadata) {
    super(
      `Missing required configuration fields: ${missingFields.join(', ')}`,
      McpErrorCode.MCP_MISSING_REQUIRED_CONFIG,
      400,
      metadata,
    );
  }
}

export class McpInvalidConfigKeysError extends McpError {
  constructor(invalidKeys: string[], metadata?: ErrorMetadata) {
    super(
      `Unknown config keys: ${invalidKeys.join(', ')}`,
      McpErrorCode.MCP_INVALID_CONFIG_KEYS,
      400,
      metadata,
    );
  }
}

export class InvalidServerUrlError extends McpError {
  constructor(serverUrl: string, metadata?: ErrorMetadata) {
    super(
      `Invalid server URL: ${serverUrl}`,
      McpErrorCode.INVALID_SERVER_URL,
      400,
      metadata,
    );
  }
}
