import { SubscriptionType } from 'src/iam/subscriptions/domain/value-objects/subscription-type.enum';
import { assertValidSyncContract } from './subscription-sync';

type Contract = Parameters<typeof assertValidSyncContract>[0];

const startsAt = new Date('2026-08-01T00:00:00.000Z');
const seats = (noOfSeats: number, endsAt: Date | null = null) => ({
  type: SubscriptionType.SEAT_BASED as const,
  noOfSeats,
  startsAt,
  endsAt,
});
const credits = (monthlyCredits: number) => ({
  type: SubscriptionType.USAGE_BASED as const,
  monthlyCredits,
  startsAt,
  endsAt: null,
});
const contract = (overrides: Partial<Contract>): Contract => ({
  subscription: null,
  academyActive: false,
  revoke: false,
  ...overrides,
});

const ACADEMY = 'Revoked or absent subscriptions cannot grant Academy access';
const ALLOWANCE = 'Subscription allowance must be a positive safe integer';
const END = 'Subscription end must follow its start';

describe('assertValidSyncContract', () => {
  it.each<[string, Partial<Contract>, string]>([
    ['Academy without a subscription', { academyActive: true }, ACADEMY],
    ['Academy on revocation', { academyActive: true, revoke: true }, ACADEMY],
    [
      'a revocation that still carries a subscription, before its terms',
      { subscription: seats(0), revoke: true },
      ACADEMY,
    ],
    ['zero seats', { subscription: seats(0) }, ALLOWANCE],
    ['fractional credits', { subscription: credits(10.5) }, ALLOWANCE],
    [
      'a bad allowance before a bad end',
      { subscription: seats(-1, startsAt) },
      ALLOWANCE,
    ],
    ['an end at the start', { subscription: seats(5, startsAt) }, END],
  ])(
    'refuses %s with the code Connect expects',
    (_case, overrides, message) => {
      expect(() => assertValidSyncContract(contract(overrides))).toThrow(
        expect.objectContaining({
          code: 'EXTERNAL_SUBSCRIPTION_INVALID',
          statusCode: 422,
          message,
        }),
      );
    },
  );

  it.each<[string, Partial<Contract>]>([
    ['a plain revocation', { revoke: true }],
    [
      'Academy next to a paid subscription',
      { subscription: credits(1_000), academyActive: true },
    ],
  ])('accepts %s', (_case, overrides) => {
    expect(() => assertValidSyncContract(contract(overrides))).not.toThrow();
  });
});
