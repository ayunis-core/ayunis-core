import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

/**
 * Error codes specific to the Users domain
 */
export enum UserErrorCode {
  USER_NOT_FOUND = 'USER_NOT_FOUND',
  USER_ALREADY_EXISTS = 'USER_ALREADY_EXISTS',
  USER_AUTHENTICATION_FAILED = 'USER_AUTHENTICATION_FAILED',
  USER_ACCOUNT_LOCKED = 'USER_ACCOUNT_LOCKED',
  USER_UNAUTHORIZED = 'USER_UNAUTHORIZED',
  USER_INVALID_INPUT = 'USER_INVALID_INPUT',
  USER_UNEXPECTED_ERROR = 'USER_UNEXPECTED_ERROR',
  USER_EMAIL_MISMATCH = 'USER_EMAIL_MISMATCH',
  INVALID_EMAIL_CONFIRMATION_TOKEN = 'INVALID_EMAIL_CONFIRMATION_TOKEN',
  EMAIL_ALREADY_VERIFIED = 'EMAIL_ALREADY_VERIFIED',
  PASSWORD_RESET_EMAIL_SENDING_FAILED = 'PASSWORD_RESET_EMAIL_SENDING_FAILED',
  USER_EMAIL_PROVIDER_BLACKLISTED = 'USER_EMAIL_PROVIDER_BLACKLISTED',
  USER_NOT_SUPER_ADMIN = 'USER_NOT_SUPER_ADMIN',
  USER_SELF_DEMOTION_NOT_ALLOWED = 'USER_SELF_DEMOTION_NOT_ALLOWED',
  USER_LAST_SUPER_ADMIN = 'USER_LAST_SUPER_ADMIN',
}

/**
 * Base user error that all user-specific errors should extend
 */
export abstract class UserError extends ApplicationError {
  constructor(
    message: string,
    code: UserErrorCode,
    statusCode: number = 400,
    metadata?: ErrorMetadata,
  ) {
    super(message, code, statusCode, metadata);
  }
}

/**
 * Error thrown when a user email mismatch is detected
 */
export class UserEmailMismatchError extends UserError {
  constructor(userId: string, metadata?: ErrorMetadata) {
    super(
      `User email mismatch for user with ID '${userId}'`,
      UserErrorCode.USER_EMAIL_MISMATCH,
      400,
      metadata,
    );
  }
}

export class UserNotSuperAdminError extends UserError {
  constructor(userId: string, metadata?: ErrorMetadata) {
    super(
      `User '${userId}' is not a super admin`,
      UserErrorCode.USER_NOT_SUPER_ADMIN,
      422,
      metadata,
    );
  }
}

export class UserLastSuperAdminError extends UserError {
  constructor(metadata?: ErrorMetadata) {
    super(
      'Cannot demote the last super admin',
      UserErrorCode.USER_LAST_SUPER_ADMIN,
      409,
      metadata,
    );
  }
}
