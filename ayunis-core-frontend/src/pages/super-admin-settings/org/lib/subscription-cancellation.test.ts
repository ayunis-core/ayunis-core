import { describe, expect, it } from 'vitest';
import {
  cancellationAccessEnd,
  cancelledSubscriptionState,
  lastAccessDay,
} from './subscription-cancellation';

const NOW = new Date('2026-11-06T10:00:00Z');

const usageBased = {
  type: 'USAGE_BASED' as const,
  startsAt: '2026-01-01T00:00:00Z',
  endsAt: null,
  nextRenewalDate: null,
};

const dayKey = (date: Date) =>
  `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;

describe('cancellationAccessEnd', () => {
  it('ends a running usage-based subscription at the start of the next UTC month', () => {
    expect(cancellationAccessEnd(usageBased, NOW)).toEqual(
      new Date('2026-12-01T00:00:00Z'),
    );
  });

  it('rolls a December cancellation over to 1 January', () => {
    expect(
      cancellationAccessEnd(usageBased, new Date('2026-12-31T23:30:00Z')),
    ).toEqual(new Date('2027-01-01T00:00:00Z'));
  });

  it('keeps a fixed end that falls before the end of the month', () => {
    expect(
      cancellationAccessEnd(
        { ...usageBased, endsAt: '2026-11-20T00:00:00Z' },
        NOW,
      ),
    ).toEqual(new Date('2026-11-20T00:00:00Z'));
  });

  it('ends a seat-based subscription at its next renewal', () => {
    expect(
      cancellationAccessEnd(
        {
          ...usageBased,
          type: 'SEAT_BASED',
          nextRenewalDate: '2026-11-15T00:00:00Z',
        },
        NOW,
      ),
    ).toEqual(new Date('2026-11-15T00:00:00Z'));
  });

  it('has no end for a subscription that has not started', () => {
    expect(
      cancellationAccessEnd(
        { ...usageBased, startsAt: '2026-12-01T00:00:00Z' },
        NOW,
      ),
    ).toBeNull();
  });
});

describe('lastAccessDay', () => {
  it('is the day before a midnight end', () => {
    expect(dayKey(lastAccessDay('2026-12-01T00:00:00Z'))).toBe('2026-11-30');
  });

  it('is the same day for an end during the day', () => {
    expect(dayKey(lastAccessDay('2026-10-15T11:51:00Z'))).toBe('2026-10-15');
  });
});

describe('cancelledSubscriptionState', () => {
  it('is scheduled before the start', () => {
    expect(
      cancelledSubscriptionState(
        { startsAt: '2026-12-01T00:00:00Z', endsAt: '2026-12-01T00:00:00Z' },
        NOW,
      ),
    ).toBe('scheduled');
  });

  it('is running until the end is reached', () => {
    const subscription = {
      startsAt: '2026-01-01T00:00:00Z',
      endsAt: '2026-12-01T00:00:00Z',
    };
    expect(cancelledSubscriptionState(subscription, NOW)).toBe('running');
    expect(
      cancelledSubscriptionState(
        subscription,
        new Date('2026-12-01T00:00:00Z'),
      ),
    ).toBe('ended');
  });

  it('is never started once the start of a subscription cancelled before it has passed', () => {
    expect(
      cancelledSubscriptionState(
        { startsAt: '2026-11-01T00:00:00Z', endsAt: '2026-11-01T00:00:00Z' },
        NOW,
      ),
    ).toBe('never-started');
  });
});
