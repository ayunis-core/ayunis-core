import type { UUID } from 'crypto';
import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';

export enum SubscriptionErrorCode {
  SUBSCRIPTION_NOT_FOUND = 'SUBSCRIPTION_NOT_FOUND',
  MULTIPLE_ACTIVE_SUBSCRIPTIONS = 'MULTIPLE_ACTIVE_SUBSCRIPTIONS',
  SUBSCRIPTION_ACCESS_OVERLAP = 'SUBSCRIPTION_ACCESS_OVERLAP',
  SUBSCRIPTION_ALREADY_EXISTS = 'SUBSCRIPTION_ALREADY_EXISTS',
  SUBSCRIPTION_ALREADY_CANCELLED = 'SUBSCRIPTION_ALREADY_CANCELLED',
  SUBSCRIPTION_NOT_CANCELLED = 'SUBSCRIPTION_NOT_CANCELLED',
  INSUFFICIENT_SEATS = 'INSUFFICIENT_SEATS',
  TOO_MANY_USED_SEATS = 'TOO_MANY_USED_SEATS',
  INVALID_RENEWAL_CYCLE = 'INVALID_RENEWAL_CYCLE',
  UNAUTHORIZED_SUBSCRIPTION_ACCESS = 'UNAUTHORIZED_SUBSCRIPTION_ACCESS',
  INVALID_SUBSCRIPTION_ACCESS_END = 'INVALID_SUBSCRIPTION_ACCESS_END',
  INVALID_SUBSCRIPTION_DATA = 'INVALID_SUBSCRIPTION_DATA',
  INVALID_SUBSCRIPTION_TYPE = 'INVALID_SUBSCRIPTION_TYPE',
  SUBSCRIPTION_EXPIRED = 'SUBSCRIPTION_EXPIRED',
  UNEXPECTED_ERROR = 'UNEXPECTED_ERROR',
  PRICE_NOT_FOUND = 'PRICE_NOT_FOUND',
  CREDIT_BUDGET_EXCEEDED = 'CREDIT_BUDGET_EXCEEDED',
  NO_ACTIVE_SUBSCRIPTION = 'NO_ACTIVE_SUBSCRIPTION',
  EXTERNAL_SUBSCRIPTION_INVALID = 'EXTERNAL_SUBSCRIPTION_INVALID',
}

/**
 * Base subscription error that all subscription-specific errors should extend
 */
export abstract class SubscriptionError extends ApplicationError {
  constructor(
    message: string,
    code: SubscriptionErrorCode,
    statusCode: number = 400,
    metadata?: ErrorMetadata,
  ) {
    super(message, code, statusCode, metadata);
  }
}

/**
 * Error thrown when a subscription is not found
 */
export class SubscriptionNotFoundError extends SubscriptionError {
  constructor(orgId: UUID, metadata?: ErrorMetadata) {
    super(
      `Subscription for organization '${orgId}' not found`,
      SubscriptionErrorCode.SUBSCRIPTION_NOT_FOUND,
      404,
      {
        orgId,
        ...metadata,
      },
    );
  }
}

/**
 * Error thrown when there are multiple active subscriptions for an organization
 */
export class MultipleActiveSubscriptionsError extends SubscriptionError {
  constructor(orgId: UUID, metadata?: ErrorMetadata) {
    super(
      `Multiple active subscriptions for organization '${orgId}'`,
      SubscriptionErrorCode.MULTIPLE_ACTIVE_SUBSCRIPTIONS,
      400,
      {
        orgId,
        ...metadata,
      },
    );
  }
}

/**
 * Error thrown when a subscription already exists for an organization
 */
export class SubscriptionAccessOverlapError extends SubscriptionError {
  constructor(orgId: UUID, metadata?: ErrorMetadata) {
    super(
      `Subscription access periods overlap for organization '${orgId}'`,
      SubscriptionErrorCode.SUBSCRIPTION_ACCESS_OVERLAP,
      409,
      { orgId, ...metadata },
    );
  }
}

/**
 * Error thrown when trying to cancel an already cancelled subscription
 */
export class SubscriptionAlreadyCancelledError extends SubscriptionError {
  constructor(orgId: UUID, metadata?: ErrorMetadata) {
    super(
      `Subscription for organization '${orgId}' is already cancelled`,
      SubscriptionErrorCode.SUBSCRIPTION_ALREADY_CANCELLED,
      400,
      {
        orgId,
        ...metadata,
      },
    );
  }
}

/**
 * Error thrown when trying to uncancel a subscription that is not cancelled
 */
export class SubscriptionNotCancelledError extends SubscriptionError {
  constructor(orgId: UUID, metadata?: ErrorMetadata) {
    super(
      `Subscription for organization '${orgId}' is not cancelled`,
      SubscriptionErrorCode.SUBSCRIPTION_NOT_CANCELLED,
      400,
      {
        orgId,
        ...metadata,
      },
    );
  }
}

/**
 * Error thrown when there are insufficient seats for an operation
 */
export class InsufficientSeatsError extends SubscriptionError {
  constructor(
    requiredSeats: number,
    availableSeats: number,
    metadata?: ErrorMetadata,
  ) {
    super(
      `Insufficient seats: required ${requiredSeats}, available ${availableSeats}`,
      SubscriptionErrorCode.INSUFFICIENT_SEATS,
      400,
      {
        requiredSeats,
        availableSeats,
        ...metadata,
      },
    );
  }
}

/**
 * Error thrown when there are too many used seats
 */
export class TooManyUsedSeatsError extends SubscriptionError {
  constructor(metadata?: ErrorMetadata) {
    super(
      `Too many used seats`,
      SubscriptionErrorCode.TOO_MANY_USED_SEATS,
      400,
      metadata,
    );
  }
}

/**
 * Error thrown when subscription data is invalid
 */
export class InvalidSubscriptionDataError extends SubscriptionError {
  constructor(reason: string, metadata?: ErrorMetadata) {
    super(
      `Invalid subscription data: ${reason}`,
      SubscriptionErrorCode.INVALID_SUBSCRIPTION_DATA,
      400,
      metadata,
    );
  }
}

/**
 * Error thrown when trying to uncancel a subscription whose billing period has expired
 */
export class SubscriptionExpiredError extends SubscriptionError {
  constructor(orgId: UUID, metadata?: ErrorMetadata) {
    super(
      `Subscription for organization '${orgId}' has expired and cannot be uncancelled`,
      SubscriptionErrorCode.SUBSCRIPTION_EXPIRED,
      400,
      {
        orgId,
        ...metadata,
      },
    );
  }
}

export class InvalidSubscriptionAccessEndError extends SubscriptionError {
  constructor() {
    super(
      'Access end must be after the subscription start',
      SubscriptionErrorCode.INVALID_SUBSCRIPTION_ACCESS_END,
      400,
    );
  }
}

/** An external contract Core can't apply. Ayunis Connect receives the code. */
export class InvalidSubscriptionSyncError extends SubscriptionError {
  constructor(reason: string) {
    super(reason, SubscriptionErrorCode.EXTERNAL_SUBSCRIPTION_INVALID, 422);
  }
}
