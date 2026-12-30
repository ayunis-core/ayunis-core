import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import type { SubscriptionType } from './value-objects/subscription-type.enum';
import { SubscriptionLifecycleStatus } from './value-objects/subscription-lifecycle-status.enum';
import {
  SubscriptionBillingInfo,
  type SubscriptionBillingInfoParams,
} from './subscription-billing-info.entity';
import {
  InvalidSubscriptionAccessEndError,
  InvalidSubscriptionDataError,
  SubscriptionAlreadyCancelledError,
  SubscriptionExpiredError,
  SubscriptionNotCancelledError,
} from './subscription.errors';

export interface SubscriptionParams {
  id?: UUID;
  createdAt?: Date;
  updatedAt?: Date;
  cancelledAt?: Date | null;
  endsAt?: Date | null;
  originalEndsAt?: Date | null;
  startsAt?: Date;
  orgId: UUID;
  billingInfo: SubscriptionBillingInfo;
}

export abstract class Subscription {
  id: UUID;
  createdAt: Date;
  updatedAt: Date;
  cancelledAt: Date | null;
  endsAt: Date | null;
  originalEndsAt: Date | null;
  startsAt: Date;
  orgId: UUID;
  billingInfo: SubscriptionBillingInfo;
  abstract readonly type: SubscriptionType;

  protected constructor(params: SubscriptionParams) {
    this.id = params.id ?? randomUUID();
    this.createdAt = params.createdAt ?? new Date();
    this.updatedAt = params.updatedAt ?? new Date();
    this.cancelledAt = params.cancelledAt ?? null;
    this.endsAt = params.endsAt ?? null;
    this.originalEndsAt = params.originalEndsAt ?? null;
    this.startsAt = params.startsAt ?? new Date();
    this.orgId = params.orgId;
    this.billingInfo = params.billingInfo;
  }

  /** The end of the paid period that `date` falls into. */
  protected abstract paidPeriodEnd(date: Date): Date;

  /**
   * When access ends, `null` while it is open-ended. Mirrored in SQL by the
   * orgs module's org-lifecycle-sql.ts (super-admin lifecycle status); its
   * integration spec fails if the two disagree.
   */
  accessEnd(): Date | null {
    if (this.endsAt) return this.endsAt;
    return this.cancelledAt ? this.unstoredCancellationEnd() : null;
  }

  /** Until when a cancellation at `cancelledAt` keeps serving. */
  cancellationAccessEnd(cancelledAt: Date): Date {
    return cancelledAt < this.startsAt
      ? this.startsAt
      : this.paidPeriodEnd(cancelledAt);
  }

  /** Serving at `now`. Mirrored in SQL, see `accessEnd`. */
  isActive(now = new Date()): boolean {
    return now >= this.startsAt && this.hasOpenAccess(now);
  }

  /**
   * Has granted access by `now`. A subscription cancelled before its start
   * never did. Mirrored in SQL by the orgs module's org-lifecycle-sql.ts
   * (WAS_EVER_ACTIVE); its integration spec fails if the two disagree.
   */
  wasEverActive(now = new Date()): boolean {
    if (now < this.startsAt) return false;
    const end = this.accessEnd();
    return end === null || end > this.startsAt;
  }

  /** Access has not ended yet; it may still have to start. */
  hasOpenAccess(now = new Date()): boolean {
    const end = this.accessEnd();
    return end === null || end > now;
  }

  /** Has open access that covers any time at all. */
  hasUnendedAccessPeriod(now = new Date()): boolean {
    const end = this.accessEnd();
    return end === null || (end > now && end > this.startsAt);
  }

  lifecycleStatus(now = new Date()): SubscriptionLifecycleStatus {
    if (this.endsAt && now >= this.endsAt) {
      return SubscriptionLifecycleStatus.HISTORICAL;
    }
    if (this.cancelledAt) {
      return this.isActive(now)
        ? SubscriptionLifecycleStatus.CANCELLED
        : SubscriptionLifecycleStatus.HISTORICAL;
    }
    return now < this.startsAt
      ? SubscriptionLifecycleStatus.SCHEDULED
      : SubscriptionLifecycleStatus.ACTIVE;
  }

  nextRenewalDate(now = new Date()): Date {
    return now < this.startsAt ? this.startsAt : this.paidPeriodEnd(now);
  }

  /** `renewalDate`, or `null` when access ends by then and nothing renews. */
  upcomingRenewal(renewalDate: Date): Date | null {
    const end = this.accessEnd();
    return end && renewalDate >= end ? null : renewalDate;
  }

  /** Ends renewal; access runs until the paid period or an earlier fixed end. */
  cancel(now: Date): void {
    if (this.cancelledAt) {
      throw new SubscriptionAlreadyCancelledError(this.orgId);
    }
    this.endsAt = earlierDate(this.endsAt, this.cancellationAccessEnd(now));
    this.cancelledAt = now;
  }

  /** Restores renewal and the original fixed end, if there was one. */
  uncancel(now: Date): void {
    if (!this.cancelledAt) {
      throw new SubscriptionNotCancelledError(this.orgId);
    }
    if (!this.canUncancel(now)) {
      throw new SubscriptionExpiredError(this.orgId);
    }
    this.cancelledAt = null;
    this.endsAt = this.originalEndsAt;
  }

  /**
   * Ends access at `endsAt`. An ended subscription no longer renews, and
   * readers that key on `cancelledAt` (user export) must not treat it as
   * current.
   */
  endAccess(endsAt: Date, now: Date): void {
    this.endsAt = endsAt;
    this.cancelledAt ??= now;
  }

  /** Ends access in the past, to repair overlapping subscriptions. */
  correctAccessEnd(endsAt: Date, now: Date): void {
    if (
      Number.isNaN(endsAt.getTime()) ||
      endsAt < this.startsAt ||
      endsAt > now
    ) {
      throw new InvalidSubscriptionDataError(
        'Access end must be between the subscription start and now',
      );
    }
    this.endAccess(endsAt, now);
  }

  /** When access ends if another subscription takes over at `takeover`. */
  accessEndOnReplacement(takeover: Date): Date {
    return earlierDate(this.accessEnd(), takeover);
  }

  moveStart(startsAt: Date): void {
    if (this.cancelledAt) {
      throw new SubscriptionAlreadyCancelledError(this.orgId);
    }
    if (this.endsAt && startsAt >= this.endsAt) {
      throw new InvalidSubscriptionAccessEndError();
    }
    this.startsAt = startsAt;
  }

  changeBillingInfo(changes: Partial<SubscriptionBillingInfoParams>): void {
    this.billingInfo = new SubscriptionBillingInfo({
      ...this.billingInfo,
      ...changes,
    });
  }

  /** Makes this the updated version of `previous` instead of a new record. */
  continueFrom(previous: Subscription): void {
    this.id = previous.id;
    this.createdAt = previous.createdAt;
    this.billingInfo.id = previous.billingInfo.id;
    this.billingInfo.createdAt = previous.billingInfo.createdAt;
  }

  /**
   * A cancellation synced without an end date gets Core's own cutoff, stored
   * once. A cancellation Core already holds keeps the end it was stored with,
   * including none: deriving it again could extend or restore access.
   */
  settleSyncedCancellation(previous: Subscription | null): void {
    if (!this.cancelledAt || this.endsAt) return;
    const alreadyStored =
      previous !== null &&
      previous.id === this.id &&
      previous.cancelledAt?.getTime() === this.cancelledAt.getTime();
    this.endsAt = alreadyStored
      ? previous.endsAt
      : this.cancellationAccessEnd(this.cancelledAt);
  }

  markUpdated(now: Date): void {
    this.updatedAt = now;
  }

  clone(): this {
    const copy = structuredClone(this);
    Object.setPrototypeOf(copy, Object.getPrototypeOf(this) as object);
    copy.billingInfo = new SubscriptionBillingInfo(this.billingInfo);
    return copy;
  }

  /** The end of a cancellation that was stored without one. */
  protected unstoredCancellationEnd(): Date | null {
    return this.cancelledAt && this.cancellationAccessEnd(this.cancelledAt);
  }

  /** Limits a new subscription to a fixed end. */
  protected limitTo(end: Date | undefined): this {
    if (end && (!Number.isFinite(end.getTime()) || end <= this.startsAt)) {
      throw new InvalidSubscriptionAccessEndError();
    }
    this.endsAt = end ?? null;
    this.originalEndsAt = end ?? null;
    return this;
  }

  private canUncancel(now: Date): boolean {
    if (this.originalEndsAt && now >= this.originalEndsAt) return false;
    // Nothing has elapsed for a subscription that has not started, so it cannot
    // have expired. isActive answers "is it still serving", which is a
    // different question and is false for a scheduled subscription.
    return now < this.startsAt || this.isActive(now);
  }
}

function earlierDate(left: Date | null, right: Date): Date {
  return left && left < right ? left : right;
}
