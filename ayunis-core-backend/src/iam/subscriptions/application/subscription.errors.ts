import type { UUID } from 'crypto';
import type { ErrorMetadata } from 'src/common/errors/base.error';
import {
  SubscriptionError,
  SubscriptionErrorCode,
} from 'src/iam/subscriptions/domain/subscription.errors';

export class SubscriptionAlreadyExistsError extends SubscriptionError {
  constructor(orgId: UUID, metadata?: ErrorMetadata) {
    super(
      `Subscription for organization '${orgId}' already exists`,
      SubscriptionErrorCode.SUBSCRIPTION_ALREADY_EXISTS,
      409,
      {
        orgId,
        ...metadata,
      },
    );
  }
}

/**
 * Error thrown when an invalid renewal cycle is provided
 */
export class InvalidRenewalCycleError extends SubscriptionError {
  constructor(cycle: string, metadata?: ErrorMetadata) {
    super(
      `Invalid renewal cycle: ${cycle}`,
      SubscriptionErrorCode.INVALID_RENEWAL_CYCLE,
      400,
      {
        cycle,
        ...metadata,
      },
    );
  }
}

/**
 * Error thrown when user tries to access a subscription they're not authorized for
 */
export class UnauthorizedSubscriptionAccessError extends SubscriptionError {
  constructor(userId: UUID, orgId: UUID, metadata?: ErrorMetadata) {
    super(
      `User '${userId}' is not authorized to access subscription for organization '${orgId}'`,
      SubscriptionErrorCode.UNAUTHORIZED_SUBSCRIPTION_ACCESS,
      403,
      {
        userId,
        orgId,
        ...metadata,
      },
    );
  }
}

/**
 * Error thrown when an unexpected error occurs
 */
export class UnexpectedSubscriptionError extends SubscriptionError {
  // Accepts an Error so it can be used as the @HandleUnexpectedErrors boundary,
  // which hands the decorator the raw cause.
  constructor(reason?: string | Error, metadata?: ErrorMetadata) {
    const detail = reason instanceof Error ? reason.message : reason;
    super(
      detail ? `Unexpected error: ${detail}` : 'Unexpected error',
      SubscriptionErrorCode.UNEXPECTED_ERROR,
      500,
      metadata,
    );
  }
}

export class UnexpectedSeatAdmissionError extends SubscriptionError {
  constructor(error: Error) {
    super(
      'Unexpected error checking seat admission',
      SubscriptionErrorCode.UNEXPECTED_ERROR,
      500,
      { error },
    );
  }
}

/**
 * Error thrown when an operation is attempted on the wrong subscription type
 */
export class InvalidSubscriptionTypeError extends SubscriptionError {
  constructor(reason: string, metadata?: ErrorMetadata) {
    super(
      `Invalid subscription type: ${reason}`,
      SubscriptionErrorCode.INVALID_SUBSCRIPTION_TYPE,
      400,
      metadata,
    );
  }
}

/**
 * Error thrown when the price is not found
 */
export class PriceNotFoundError extends SubscriptionError {
  constructor(metadata?: ErrorMetadata) {
    super(
      `Price not found`,
      SubscriptionErrorCode.PRICE_NOT_FOUND,
      500,
      metadata,
    );
  }
}

/**
 * Error thrown when the organization's credit budget for the current month
 * has been exhausted (usage-based subscriptions only).
 */
export class CreditBudgetExceededError extends SubscriptionError {
  constructor(metadata?: ErrorMetadata) {
    super(
      'Credit limit for this month reached',
      SubscriptionErrorCode.CREDIT_BUDGET_EXCEEDED,
      429,
      metadata,
    );
  }
}

/**
 * A paid call of an organization with neither an active subscription nor a
 * trial: it never had one, or a subscription that started ended it.
 */
export class NoActiveSubscriptionError extends SubscriptionError {
  constructor(metadata?: ErrorMetadata) {
    super(
      'Your organization has no active subscription. Get a paid plan to continue.',
      SubscriptionErrorCode.NO_ACTIVE_SUBSCRIPTION,
      403,
      metadata,
    );
  }
}
