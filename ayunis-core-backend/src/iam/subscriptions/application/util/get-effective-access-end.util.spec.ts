import { randomUUID } from 'crypto';
import { SubscriptionBillingInfo } from 'src/iam/subscriptions/domain/subscription-billing-info.entity';
import { UsageBasedSubscription } from 'src/iam/subscriptions/domain/usage-based-subscription.entity';
import { getCancellationAccessEnd } from './get-cancellation-access-end.util';
import { getEffectiveAccessEnd } from './get-effective-access-end.util';

function usageBased(
  overrides: Partial<{ cancelledAt: Date; endsAt: Date; startsAt: Date }> = {},
): UsageBasedSubscription {
  return new UsageBasedSubscription({
    orgId: randomUUID(),
    monthlyCredits: 1000,
    startsAt: overrides.startsAt ?? new Date('2025-01-01T00:00:00Z'),
    cancelledAt: overrides.cancelledAt ?? null,
    endsAt: overrides.endsAt ?? null,
    billingInfo: new SubscriptionBillingInfo({
      companyName: 'Gemeinde Musterstadt',
      street: 'Hauptstraße',
      houseNumber: '1',
      postalCode: '12345',
      city: 'Musterstadt',
      country: 'DE',
    }),
  });
}

describe('getCancellationAccessEnd for usage-based subscriptions', () => {
  it('ends at the start of the next UTC month', () => {
    expect(
      getCancellationAccessEnd(usageBased(), new Date('2025-06-10T09:00:00Z')),
    ).toEqual(new Date('2025-07-01T00:00:00Z'));
  });

  it('rolls a December cancellation over to 1 January', () => {
    expect(
      getCancellationAccessEnd(usageBased(), new Date('2025-12-31T23:30:00Z')),
    ).toEqual(new Date('2026-01-01T00:00:00Z'));
  });

  it('ends at the start date when cancelled before the start', () => {
    const startsAt = new Date('2025-09-01T00:00:00Z');
    expect(
      getCancellationAccessEnd(
        usageBased({ startsAt }),
        new Date('2025-06-10T09:00:00Z'),
      ),
    ).toEqual(startsAt);
  });
});

describe('getEffectiveAccessEnd for usage-based subscriptions', () => {
  it('reads the stored end of a cancelled subscription', () => {
    const endsAt = new Date('2025-07-01T00:00:00Z');
    expect(
      getEffectiveAccessEnd(
        usageBased({ cancelledAt: new Date('2025-06-10T09:00:00Z'), endsAt }),
      ),
    ).toEqual(endsAt);
  });

  it('keeps the cancellation time as the end of a cancellation stored without one', () => {
    const cancelledAt = new Date('2025-06-10T09:00:00Z');
    expect(getEffectiveAccessEnd(usageBased({ cancelledAt }))).toEqual(
      cancelledAt,
    );
  });

  it('never ends an uncancelled subscription without a stored end', () => {
    expect(getEffectiveAccessEnd(usageBased())).toBeNull();
  });
});
