import type { UUID } from 'crypto';
import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

export enum TrialErrorCode {
  TRIAL_NOT_FOUND = 'TRIAL_NOT_FOUND',
  TRIAL_ALREADY_EXISTS = 'TRIAL_ALREADY_EXISTS',
  TRIAL_CREDITS_EXHAUSTED = 'TRIAL_CREDITS_EXHAUSTED',
  UNEXPECTED_ERROR = 'UNEXPECTED_ERROR',
}

/**
 * Base trial error that all trial-specific errors should extend
 */
export abstract class TrialError extends ApplicationError {
  constructor(
    message: string,
    code: TrialErrorCode,
    statusCode: number = 400,
    metadata?: ErrorMetadata,
  ) {
    super(message, code, statusCode, metadata);
  }
}

/**
 * Error thrown when a trial is not found
 */
export class TrialNotFoundError extends TrialError {
  constructor(orgId: UUID, metadata?: ErrorMetadata) {
    super(
      `Trial for organization '${orgId}' not found`,
      TrialErrorCode.TRIAL_NOT_FOUND,
      404,
      {
        orgId,
        ...metadata,
      },
    );
  }
}

/**
 * Error thrown when a trial already exists for an organization
 */
export class TrialAlreadyExistsError extends TrialError {
  constructor(orgId: UUID, metadata?: ErrorMetadata) {
    super(
      `Trial for organization '${orgId}' already exists`,
      TrialErrorCode.TRIAL_ALREADY_EXISTS,
      409,
      {
        orgId,
        ...metadata,
      },
    );
  }
}

/**
 * A paid call of an organization without an active subscription whose trial
 * has no credits left. The metadata stays free of credit figures: org admins
 * and users must not see the trial's allowance or usage.
 */
export class TrialCreditsExhaustedError extends TrialError {
  constructor(metadata?: ErrorMetadata) {
    super(
      'Your trial credits are used up. Upgrade to a paid plan to continue.',
      TrialErrorCode.TRIAL_CREDITS_EXHAUSTED,
      403,
      metadata,
    );
  }
}

export class UnexpectedTrialError extends TrialError {
  constructor(error: Error) {
    super('Unexpected trial error', TrialErrorCode.UNEXPECTED_ERROR, 500, {
      error,
    });
  }
}
