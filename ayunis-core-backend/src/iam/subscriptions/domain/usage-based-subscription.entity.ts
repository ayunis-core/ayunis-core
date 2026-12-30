import type { UUID } from 'crypto';
import { SubscriptionType } from './value-objects/subscription-type.enum';
import { Subscription, type SubscriptionParams } from './subscription.entity';
import type { SubscriptionBillingInfo } from './subscription-billing-info.entity';
import { InvalidSubscriptionDataError } from './subscription.errors';

export interface UsageBasedSubscriptionParams extends SubscriptionParams {
  monthlyCredits: number;
}

export class UsageBasedSubscription extends Subscription {
  readonly type = SubscriptionType.USAGE_BASED;
  monthlyCredits: number;

  constructor(params: UsageBasedSubscriptionParams) {
    super(params);
    this.monthlyCredits = params.monthlyCredits;
  }

  static create(params: {
    orgId: UUID;
    monthlyCredits: number | undefined;
    billingInfo: SubscriptionBillingInfo;
    startsAt?: Date;
    endsAt?: Date;
    cancelledAt?: Date | null;
  }): UsageBasedSubscription {
    const { endsAt, monthlyCredits, ...rest } = params;
    if (!monthlyCredits || monthlyCredits <= 0) {
      throw new InvalidSubscriptionDataError(
        'Monthly credits must be greater than 0 for usage-based subscriptions',
      );
    }
    return new UsageBasedSubscription({ ...rest, monthlyCredits }).limitTo(
      endsAt,
    );
  }

  changeMonthlyCredits(monthlyCredits: number): void {
    assertMonthlyCredits(monthlyCredits);
    this.monthlyCredits = monthlyCredits;
  }

  /**
   * Usage is billed per calendar month in UTC, so the month that was started
   * is served in full.
   */
  protected paidPeriodEnd(date: Date): Date {
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1));
  }

  /**
   * Every cancellation now stores its end. A record without one was cancelled
   * while that still ended access at once, and must stay ended: applying
   * today's month-end rule would put it back into service.
   */
  protected override unstoredCancellationEnd(): Date | null {
    return this.cancelledAt && this.cancelledAt >= this.startsAt
      ? this.cancelledAt
      : super.unstoredCancellationEnd();
  }
}

/** An existing subscription may drop to 0 credits; a new one needs some. */
export function assertMonthlyCredits(monthlyCredits: number): void {
  if (monthlyCredits < 0) {
    throw new InvalidSubscriptionDataError(
      'Monthly credits must be 0 or greater',
    );
  }
}
