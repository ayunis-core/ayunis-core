import type { ErrorMetadata } from 'src/common/errors/base.error';
import { UserError, UserErrorCode } from 'src/iam/users/domain/user.errors';

export class UserUnexpectedError extends UserError {
  constructor(error: Error, context?: string, metadata?: ErrorMetadata) {
    super(
      context
        ? `An unexpected error occurred: ${context}`
        : 'An unexpected error occurred',
      UserErrorCode.USER_UNEXPECTED_ERROR,
      500,
      {
        ...metadata,
        error: error,
      },
    );
  }
}

/**
 * Error thrown when a user is not found
 */
export class UserNotFoundError extends UserError {
  constructor(identifier: string, metadata?: ErrorMetadata) {
    super(
      `User '${identifier}' not found`,
      UserErrorCode.USER_NOT_FOUND,
      404,
      metadata,
    );
  }
}

/**
 * Error thrown when a user already exists
 */
export class UserAlreadyExistsError extends UserError {
  constructor(identifier: string, metadata?: ErrorMetadata) {
    super(
      `User with identifier '${identifier}' already exists`,
      UserErrorCode.USER_ALREADY_EXISTS,
      409,
      metadata,
    );
  }
}

/**
 * Error thrown when user authentication fails
 */
export class UserAuthenticationFailedError extends UserError {
  constructor(reason: string, metadata?: ErrorMetadata) {
    super(
      `Authentication failed: ${reason}`,
      UserErrorCode.USER_AUTHENTICATION_FAILED,
      401,
      metadata,
    );
  }
}

export class UserAccountLockedError extends UserError {
  constructor() {
    super(
      'Account locked. Contact your administrator.',
      UserErrorCode.USER_ACCOUNT_LOCKED,
      401,
    );
  }
}

/**
 * Error thrown when a user is unauthorized
 */
export class UserUnauthorizedError extends UserError {
  constructor(reason: string, metadata?: ErrorMetadata) {
    super(
      `Unauthorized: ${reason}`,
      UserErrorCode.USER_UNAUTHORIZED,
      403,
      metadata,
    );
  }
}

/**
 * Error thrown when user input is invalid
 */
export class UserInvalidInputError extends UserError {
  constructor(reason: string, metadata?: ErrorMetadata) {
    super(
      `Invalid user input: ${reason}`,
      UserErrorCode.USER_INVALID_INPUT,
      400,
      metadata,
    );
  }
}

/**
 * Error thrown when an email confirmation token is invalid
 */
export class InvalidEmailConfirmationTokenError extends UserError {
  constructor(reason?: string, metadata?: ErrorMetadata) {
    super(
      reason
        ? `Invalid email confirmation token: ${reason}`
        : 'Invalid email confirmation token',
      UserErrorCode.INVALID_EMAIL_CONFIRMATION_TOKEN,
      400,
      metadata,
    );
  }
}

/**
 * Error thrown when a user email is already verified
 */
export class UserEmailAlreadyVerifiedError extends UserError {
  constructor(reason?: string, metadata?: ErrorMetadata) {
    super(
      reason ? `Email already verified: ${reason}` : 'Email already verified',
      UserErrorCode.EMAIL_ALREADY_VERIFIED,
      400,
      metadata,
    );
  }
}

export class PasswordResetEmailSendingFailedError extends UserError {
  constructor(reason: string, metadata?: ErrorMetadata) {
    super(
      `Failed to send password reset email: ${reason}`,
      UserErrorCode.PASSWORD_RESET_EMAIL_SENDING_FAILED,
      500,
      metadata,
    );
  }
}

export class UserSelfDemotionNotAllowedError extends UserError {
  constructor(metadata?: ErrorMetadata) {
    super(
      'Cannot remove your own super admin status',
      UserErrorCode.USER_SELF_DEMOTION_NOT_ALLOWED,
      403,
      metadata,
    );
  }
}

export class UserEmailProviderBlacklistedError extends UserError {
  constructor(emailProvider: string, metadata?: ErrorMetadata) {
    super(
      `Email provider blacklisted: ${emailProvider}`,
      UserErrorCode.USER_EMAIL_PROVIDER_BLACKLISTED,
      400,
      metadata,
    );
  }
}
