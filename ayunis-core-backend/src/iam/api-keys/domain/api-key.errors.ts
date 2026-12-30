import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

export enum ApiKeyErrorCode {
  API_KEY_NOT_FOUND = 'API_KEY_NOT_FOUND',
  API_KEY_INVALID_INPUT = 'API_KEY_INVALID_INPUT',
  API_KEY_EXPIRATION_IN_PAST = 'API_KEY_EXPIRATION_IN_PAST',
  API_KEY_EXPIRED = 'API_KEY_EXPIRED',
  API_KEY_NOT_EDITABLE = 'API_KEY_NOT_EDITABLE',
  UNEXPECTED_API_KEY_ERROR = 'UNEXPECTED_API_KEY_ERROR',
}

export abstract class ApiKeyError extends ApplicationError {
  constructor(
    message: string,
    code: ApiKeyErrorCode,
    statusCode: number = 400,
    metadata?: ErrorMetadata,
  ) {
    super(message, code, statusCode, metadata);
  }
}

export class ApiKeyInvalidInputError extends ApiKeyError {
  constructor(reason: string, metadata?: ErrorMetadata) {
    super(
      `Invalid API key input: ${reason}`,
      ApiKeyErrorCode.API_KEY_INVALID_INPUT,
      400,
      metadata,
    );
  }
}

export class ApiKeyExpirationInPastError extends ApiKeyError {
  constructor(metadata?: ErrorMetadata) {
    super(
      'API key expiration date must be in the future',
      ApiKeyErrorCode.API_KEY_EXPIRATION_IN_PAST,
      400,
      metadata,
    );
  }
}
