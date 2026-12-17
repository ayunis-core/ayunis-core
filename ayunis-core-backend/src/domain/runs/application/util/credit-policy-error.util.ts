import type { RunEvent } from '@ayunis/agent-runtime';
import type { ApplicationError } from 'src/common/errors/base.error';
import {
  ApiKeyCreditLimitExceededError,
  TeamCreditLimitExceededError,
  UserCreditLimitExceededError,
} from 'src/iam/credit-limits/application/credit-limits.errors';
import {
  CreditBudgetExceededError,
  NoActiveSubscriptionError,
} from 'src/iam/subscriptions/application/subscription.errors';
import { FairUseLimitReachedError } from 'src/iam/quotas/application/quotas.errors';
import { TrialCreditsExhaustedError } from 'src/iam/trials/application/trial.errors';

type RunErrorEvent = Extract<RunEvent, { type: 'error' }>;

const CREDIT_POLICY_ERROR_FACTORIES = new Map<
  string,
  (event: RunErrorEvent) => ApplicationError
>([
  [
    'CREDIT_BUDGET_EXCEEDED',
    (event) => new CreditBudgetExceededError(event.details),
  ],
  [
    'USER_CREDIT_LIMIT_EXCEEDED',
    (event) => new UserCreditLimitExceededError(event.details),
  ],
  [
    'TEAM_CREDIT_LIMIT_EXCEEDED',
    (event) => new TeamCreditLimitExceededError(event.details),
  ],
  [
    'API_KEY_CREDIT_LIMIT_EXCEEDED',
    (event) => new ApiKeyCreditLimitExceededError(event.details),
  ],
  [
    'TRIAL_CREDITS_EXHAUSTED',
    (event) => new TrialCreditsExhaustedError(event.details),
  ],
  [
    'NO_ACTIVE_SUBSCRIPTION',
    (event) => new NoActiveSubscriptionError(event.details),
  ],
  [
    'FAIR_USE_LIMIT_REACHED',
    (event) =>
      new FairUseLimitReachedError({
        ...event.details,
        availableAt: String(event.details?.availableAt),
        window: event.details?.window === 'long' ? 'long' : 'short',
      }),
  ],
]);

export function isCreditPolicyErrorCode(code: string): boolean {
  return CREDIT_POLICY_ERROR_FACTORIES.has(code);
}

export function mapCreditPolicyError(
  event: RunErrorEvent,
): ApplicationError | undefined {
  return CREDIT_POLICY_ERROR_FACTORIES.get(event.code)?.(event);
}
