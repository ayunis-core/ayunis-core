import { SetMetadata } from '@nestjs/common';
import type { SubscriptionType } from 'src/iam/subscriptions/domain/value-objects/subscription-type.enum';

export const REQUIRE_SUBSCRIPTION_KEY = 'requiresSubscription';

export interface RequireSubscriptionOptions {
  /**
   * Only an active subscription of this type admits the organization; any
   * other active subscription is refused. Without one, a trial with credits
   * remaining admits it and a used-up trial is refused with
   * `TRIAL_CREDITS_EXHAUSTED`.
   */
  type: SubscriptionType;
}

/**
 * Marks routes that are refused, free models included, unless the
 * organization has an active subscription of the given type or a trial with
 * credits remaining. Web app features are not gated here: every paid call is
 * admitted on its own (`InferenceAdmissionGuard`), so free models stay usable.
 *
 * @example
 * ```typescript
 * @RequireSubscription({ type: SubscriptionType.USAGE_BASED })
 * @Post('v1/chat/completions')
 * apiCompletion() {}
 * ```
 */
export const RequireSubscription = (options: RequireSubscriptionOptions) =>
  SetMetadata(REQUIRE_SUBSCRIPTION_KEY, options);
