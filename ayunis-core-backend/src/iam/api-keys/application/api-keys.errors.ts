import type { ErrorMetadata } from 'src/common/errors/base.error';
import {
  ApiKeyError,
  ApiKeyErrorCode,
} from 'src/iam/api-keys/domain/api-key.errors';

export class ApiKeyNotFoundError extends ApiKeyError {
  constructor(apiKeyId?: string, metadata?: ErrorMetadata) {
    super(
      apiKeyId
        ? `API key with ID '${apiKeyId}' not found`
        : 'API key not found',
      ApiKeyErrorCode.API_KEY_NOT_FOUND,
      404,
      metadata,
    );
  }
}

// Public payload intentionally carries no metadata — `apiKeyId` is sensitive
// at validation time (it identifies which key was presented). The throw site
// logs `apiKeyId` at warn level for forensics.
export class ApiKeyExpiredError extends ApiKeyError {
  constructor() {
    super('API key has expired', ApiKeyErrorCode.API_KEY_EXPIRED, 401);
  }
}

export class ApiKeyNotEditableError extends ApiKeyError {
  constructor(apiKeyId: string) {
    super(
      'Revoked or expired API keys cannot be edited',
      ApiKeyErrorCode.API_KEY_NOT_EDITABLE,
      409,
      { apiKeyId },
    );
  }
}

export class UnexpectedApiKeyError extends ApiKeyError {
  constructor() {
    super(
      'Unexpected error occurred',
      ApiKeyErrorCode.UNEXPECTED_API_KEY_ERROR,
      500,
    );
  }
}
