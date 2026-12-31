import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

export enum InvitesErrorCode {
  INVITE_NOT_FOUND = 'INVITE_NOT_FOUND',
  INVITE_EXPIRED = 'INVITE_EXPIRED',
  INVITE_NOT_EXPIRED = 'INVITE_NOT_EXPIRED',
  INVITE_ALREADY_ACCEPTED = 'INVITE_ALREADY_ACCEPTED',
  INVALID_INVITE_TOKEN = 'INVALID_INVITE_TOKEN',
  INVITE_EMAIL_MISMATCH = 'INVITE_EMAIL_MISMATCH',
  UNAUTHORIZED_INVITE_ACCESS = 'UNAUTHORIZED_INVITE_ACCESS',
  INVITE_ROLE_ERROR = 'INVITE_ROLE_ERROR',
  INVALID_SEATS = 'INVALID_SEATS',
  INVALID_PASSWORD = 'INVALID_PASSWORD',
  INVITE_EMAIL_SENDING_FAILED = 'INVITE_EMAIL_SENDING_FAILED',
  EMAIL_NOT_AVAILABLE = 'EMAIL_NOT_AVAILABLE',
  USER_ALREADY_EXISTS = 'USER_ALREADY_EXISTS',
  UNEXPECTED_INVITE_ERROR = 'UNEXPECTED_INVITE_ERROR',
  BULK_INVITE_VALIDATION_FAILED = 'BULK_INVITE_VALIDATION_FAILED',
}

/**
 * Base invite error that all invite-specific errors should extend
 */
export abstract class InviteError extends ApplicationError {
  constructor(
    message: string,
    code: InvitesErrorCode,
    statusCode: number = 400,
    metadata?: ErrorMetadata,
  ) {
    super(message, code, statusCode, metadata);
  }
}

/**
 * Error thrown when trying to resend an invite that has not expired yet
 */
export class InviteNotExpiredError extends InviteError {
  constructor(inviteId: string, metadata?: ErrorMetadata) {
    super(
      `Invite with ID '${inviteId}' has not expired yet`,
      InvitesErrorCode.INVITE_NOT_EXPIRED,
      400,
      {
        inviteId,
        ...metadata,
      },
    );
  }
}

/**
 * Error thrown when an invite has already been accepted
 */
export class InviteAlreadyAcceptedError extends InviteError {
  constructor(metadata?: ErrorMetadata) {
    super(
      'Invite has already been accepted',
      InvitesErrorCode.INVITE_ALREADY_ACCEPTED,
      400,
      metadata,
    );
  }
}
