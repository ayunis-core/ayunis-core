import { randomUUID } from 'crypto';
import type { SubscriptionRepository } from 'src/iam/subscriptions/application/ports/subscription.repository.port';
import { SeatBasedSubscription } from 'src/iam/subscriptions/domain/seat-based-subscription.entity';
import { SubscriptionBillingInfo } from 'src/iam/subscriptions/domain/subscription-billing-info.entity';
import type { Subscription } from 'src/iam/subscriptions/domain/subscription.entity';
import { UsageBasedSubscription } from 'src/iam/subscriptions/domain/usage-based-subscription.entity';
import { RenewalCycle } from 'src/iam/subscriptions/domain/value-objects/renewal-cycle.enum';
import { GetFirstAccessStartQuery } from './get-first-access-start.query';
import { GetFirstAccessStartUseCase } from './get-first-access-start.use-case';

const orgId = randomUUID();
const billingInfo = new SubscriptionBillingInfo({
  companyName: 'Gemeinde Musterstadt',
  street: 'Hauptstraße',
  houseNumber: '1',
  postalCode: '12345',
  city: 'Musterstadt',
  country: 'DE',
});

const seatBased = (
  startsAt: string,
  access: { cancelledAt?: string; endsAt?: string } = {},
) =>
  new SeatBasedSubscription({
    orgId,
    noOfSeats: 10,
    pricePerSeat: 9.99,
    renewalCycle: RenewalCycle.MONTHLY,
    renewalCycleAnchor: new Date(startsAt),
    startsAt: new Date(startsAt),
    cancelledAt: access.cancelledAt ? new Date(access.cancelledAt) : null,
    endsAt: access.endsAt ? new Date(access.endsAt) : null,
    billingInfo,
  });

const usageBased = (startsAt: string, endsAt?: string) =>
  new UsageBasedSubscription({
    orgId,
    monthlyCredits: 1_000,
    startsAt: new Date(startsAt),
    cancelledAt: null,
    endsAt: endsAt ? new Date(endsAt) : null,
    billingInfo,
  });

describe('GetFirstAccessStartUseCase', () => {
  const firstAccessStart = (subscriptions: Subscription[]) =>
    new GetFirstAccessStartUseCase({
      findByOrgId: async () => subscriptions,
    } as unknown as SubscriptionRepository).execute(
      new GetFirstAccessStartQuery(orgId),
    );

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-06-15T12:00:00.000Z'));
  });

  afterEach(() => jest.useRealTimers());

  it('is null for an organization that never had a subscription', async () => {
    expect(await firstAccessStart([])).toBeNull();
  });

  it('does not count a subscription scheduled to start in the future', async () => {
    expect(await firstAccessStart([seatBased('2026-07-01')])).toBeNull();
  });

  it('does not count a subscription cancelled before it started', async () => {
    expect(
      await firstAccessStart([
        seatBased('2026-03-01', { cancelledAt: '2026-02-20' }),
      ]),
    ).toBeNull();
  });

  it('keeps the start of a subscription that has since ended', async () => {
    expect(
      await firstAccessStart([usageBased('2026-02-01', '2026-03-01')]),
    ).toEqual(new Date('2026-02-01'));
  });

  it('returns the earliest start of every type and source', async () => {
    expect(
      await firstAccessStart([
        seatBased('2026-05-01'),
        usageBased('2026-01-10', '2026-04-30'),
        seatBased('2026-09-01'),
      ]),
    ).toEqual(new Date('2026-01-10'));
  });
});
