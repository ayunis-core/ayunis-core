import type { ErrorMetadata } from 'src/common/errors/base.error';
import { ApplicationError } from 'src/common/errors/base.error';
import { HttpStatus } from '@nestjs/common';
import {
  ApiKeyCreditLimitExceededError,
  TeamCreditLimitExceededError,
  UserCreditLimitExceededError,
} from 'src/iam/credit-limits/application/credit-limits.errors';
import {
  CreditBudgetExceededError,
  NoActiveSubscriptionError,
} from 'src/iam/subscriptions/application/subscription.errors';
import { TrialCreditsExhaustedError } from 'src/iam/trials/application/trial.errors';

export enum QuotaErrorCode {
  QUOTA_EXCEEDED = 'QUOTA_EXCEEDED',
}

export abstract class QuotaError extends ApplicationError {
  constructor(
    message: string,
    code: QuotaErrorCode,
    statusCode: number = 429,
    metadata?: ErrorMetadata,
  ) {
    super(message, code, statusCode, metadata);
  }
}

export class QuotaExceededError extends QuotaError {
  constructor(
    quotaType: string,
    limit: number,
    windowMs: number,
    retryAfterSeconds: number,
    metadata?: ErrorMetadata,
  ) {
    // The message intentionally omits the configured limit and the internal
    // `quotaType` identifier — both are super-admin-configurable
    // implementation details that should not leak into logs, HTTP response
    // bodies, or LLM tool results. Consumers that need the numbers can read
    // them from `metadata`.
    super(
      `Fair use limit reached. Try again in ${Math.ceil(retryAfterSeconds / 60)} minutes.`,
      QuotaErrorCode.QUOTA_EXCEEDED,
      HttpStatus.TOO_MANY_REQUESTS,
      { quotaType, limit, windowMs, retryAfterSeconds, ...metadata },
    );
  }
}

/**
 * Whether `error` is a refusal for an exhausted credit budget or limit, used-up
 * trial credits or the lack of both a subscription and a trial.
 */
export function isCreditExhaustion(error: unknown): boolean {
  return (
    error instanceof CreditBudgetExceededError ||
    error instanceof UserCreditLimitExceededError ||
    error instanceof TeamCreditLimitExceededError ||
    error instanceof ApiKeyCreditLimitExceededError ||
    error instanceof TrialCreditsExhaustedError ||
    error instanceof NoActiveSubscriptionError
  );
}
