import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SubscriptionResponseDto } from '@ayunis/api-client';
import SubscriptionCancellationSection from './SubscriptionCancellationSection';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
const confirm = vi.hoisted(() => vi.fn());
vi.mock('@/widgets/confirmation-modal', () => ({
  useConfirmation: () => ({ confirm }),
}));
vi.mock(
  '@/pages/super-admin-settings/org/api/useSuperAdminSubscriptionCancel',
  () => ({
    default: () => ({ cancelSubscription: vi.fn() }),
  }),
);
vi.mock(
  '@/pages/super-admin-settings/org/api/useSuperAdminSubscriptionUncancel',
  () => ({
    default: () => ({ uncancelSubscription: vi.fn() }),
  }),
);
vi.mock('./SubscriptionStartDateUpdateDialog', () => ({ default: () => null }));

const subscription: SubscriptionResponseDto = {
  id: 'subscription',
  orgId: 'org',
  type: 'SEAT_BASED',
  createdAt: '2025-01-01T00:00:00Z',
  updatedAt: '2025-01-01T00:00:00Z',
  billingInfo: {
    companyName: 'Town',
    street: 'Main',
    houseNumber: '1',
    postalCode: '10115',
    city: 'Berlin',
    country: 'DE',
  },
  startsAt: '2025-01-01T00:00:00Z',
  endsAt: '2090-08-01T00:00:00Z',
  nextRenewalDate: null,
};

describe('SubscriptionCancellationSection bounded term', () => {
  it('shows an elapsed term as historical without mutation controls', () => {
    render(
      <SubscriptionCancellationSection
        subscription={{ ...subscription, endsAt: '2020-01-01T00:00:00Z' }}
        orgId="org"
      />,
    );
    expect(
      screen.getByText('subscriptionHistory.status.HISTORICAL'),
    ).toBeTruthy();
    expect(screen.queryByText('subscription.active')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByTestId('subscription-access-end')).toBeTruthy();
  });

  it('shows the access end without advertising a renewal when none remains', () => {
    render(
      <SubscriptionCancellationSection
        subscription={subscription}
        orgId="org"
      />,
    );
    expect(screen.getByText('subscription.endsAt')).toBeTruthy();
    expect(screen.queryByText('subscription.nextRenewalDate')).toBeNull();
  });

  it('shows a renewal before the end alongside the access boundary', () => {
    render(
      <SubscriptionCancellationSection
        subscription={{
          ...subscription,
          nextRenewalDate: '2026-07-01T00:00:00Z',
        }}
        orgId="org"
      />,
    );
    expect(screen.getByText('subscription.endsAt')).toBeTruthy();
    expect(screen.getByText('subscription.nextRenewalDate')).toBeTruthy();
  });

  it('preserves the billing date for an open-ended term', () => {
    render(
      <SubscriptionCancellationSection
        subscription={{
          ...subscription,
          endsAt: null,
          nextRenewalDate: '2026-07-01T00:00:00Z',
        }}
        orgId="org"
      />,
    );
    expect(screen.queryByText('subscription.endsAt')).toBeNull();
    expect(screen.getByText('subscription.nextRenewalDate')).toBeTruthy();
  });
});

describe('SubscriptionCancellationSection cancellation copy', () => {
  const usageBased: SubscriptionResponseDto = {
    ...subscription,
    type: 'USAGE_BASED',
    startsAt: '2026-01-01T00:00:00Z',
    endsAt: null,
  };

  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-11-06T10:00:00Z') });
    confirm.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // The generated type models the nullable date as an object.
  const cancelledAt = (iso: string) =>
    iso as unknown as SubscriptionResponseDto['cancelledAt'];

  const renderSection = (overrides: Partial<SubscriptionResponseDto>) =>
    render(
      <SubscriptionCancellationSection
        subscription={{ ...usageBased, ...overrides }}
        orgId="org"
      />,
    );

  const confirmedDescription = () =>
    (confirm.mock.calls[0][0] as { description: string }).description;

  it('announces the end of access when cancelling a running subscription', () => {
    renderSection({});
    fireEvent.click(screen.getByText('subscription.cancel'));
    expect(confirmedDescription()).toBe(
      'subscription.cancelDescriptionRunning',
    );
  });

  it('announces that a scheduled subscription will not start', () => {
    renderSection({ startsAt: '2026-12-01T00:00:00Z' });
    fireEvent.click(screen.getByText('subscription.cancel'));
    expect(confirmedDescription()).toBe(
      'subscription.cancelDescriptionScheduled',
    );
  });

  it('shows how long a cancelled subscription keeps running and offers to restore it', () => {
    renderSection({
      cancelledAt: cancelledAt('2026-11-06T09:00:00Z'),
      endsAt: '2026-12-01T00:00:00Z',
    });
    expect(screen.getByText('subscription.cancelledRunsUntil')).toBeTruthy();
    expect(screen.getByText('subscription.reactivate')).toBeTruthy();
  });

  it('shows that a cancelled scheduled subscription will not start and offers to restore it', () => {
    renderSection({
      startsAt: '2026-12-01T00:00:00Z',
      cancelledAt: cancelledAt('2026-11-06T09:00:00Z'),
      endsAt: '2026-12-01T00:00:00Z',
    });
    expect(screen.getByText('subscription.cancelledWillNotStart')).toBeTruthy();
    expect(screen.getByText('subscription.reactivate')).toBeTruthy();
  });

  it('shows that a subscription cancelled before its start never started, without a date or restore', () => {
    renderSection({
      startsAt: '2026-11-01T00:00:00Z',
      cancelledAt: cancelledAt('2026-10-20T09:00:00Z'),
      endsAt: '2026-11-01T00:00:00Z',
    });
    expect(screen.getByText('subscription.cancelledNeverStarted')).toBeTruthy();
    expect(screen.queryByText('subscription.cancelledEndedOn')).toBeNull();
    expect(screen.queryByText('subscription.reactivate')).toBeNull();
  });

  it('shows when a cancelled subscription ended and no longer offers to restore it', () => {
    renderSection({
      cancelledAt: cancelledAt('2026-10-06T09:00:00Z'),
      endsAt: '2026-11-01T00:00:00Z',
    });
    expect(screen.getByText('subscription.cancelledEndedOn')).toBeTruthy();
    expect(screen.queryByText('subscription.reactivate')).toBeNull();
  });
});
