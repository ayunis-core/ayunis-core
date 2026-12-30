import type { UUID } from 'crypto';
import { RenewalCycle } from './value-objects/renewal-cycle.enum';
import { SubscriptionType } from './value-objects/subscription-type.enum';
import { Subscription, type SubscriptionParams } from './subscription.entity';
import type { SubscriptionBillingInfo } from './subscription-billing-info.entity';
import { InsufficientSeatsError } from './subscription.errors';
import { getNextDate } from './renewal-period';
import {
  assertPositiveSeatCount,
  assertSeatsCoverUsage,
  occupiedSeats,
  type SeatUsage,
} from './seat-allocation';

export interface SeatBasedSubscriptionParams extends SubscriptionParams {
  noOfSeats: number;
  pricePerSeat: number;
  renewalCycle: RenewalCycle;
  renewalCycleAnchor: Date;
}

export class SeatBasedSubscription extends Subscription {
  readonly type = SubscriptionType.SEAT_BASED;
  noOfSeats: number;
  pricePerSeat: number;
  renewalCycle: RenewalCycle;
  renewalCycleAnchor: Date;

  constructor(params: SeatBasedSubscriptionParams) {
    super(params);
    this.noOfSeats = params.noOfSeats;
    this.pricePerSeat = params.pricePerSeat;
    this.renewalCycle = params.renewalCycle;
    this.renewalCycleAnchor = params.renewalCycleAnchor;
  }

  /** A new subscription; renews yearly, from its start unless given an anchor. */
  static create(params: {
    orgId: UUID;
    noOfSeats: number;
    pricePerSeat: number;
    billingInfo: SubscriptionBillingInfo;
    startsAt?: Date;
    endsAt?: Date;
    cancelledAt?: Date | null;
    renewalCycleAnchor?: Date;
  }): SeatBasedSubscription {
    const { endsAt, startsAt = new Date(), ...rest } = params;
    assertPositiveSeatCount(params.noOfSeats);
    return new SeatBasedSubscription({
      ...rest,
      startsAt,
      renewalCycle: RenewalCycle.YEARLY,
      renewalCycleAnchor: params.renewalCycleAnchor ?? startsAt,
    }).limitTo(endsAt);
  }

  /** Seats already granted stay valid even if usage has outgrown them. */
  hasSeatAllocation(orgId: UUID, noOfSeats: number | undefined): boolean {
    return this.orgId === orgId && this.noOfSeats === noOfSeats;
  }

  availableSeats(usage: SeatUsage): number {
    return this.noOfSeats - occupiedSeats(usage);
  }

  assertSeatAvailable(usage: SeatUsage): void {
    const available = this.availableSeats(usage);
    if (available < 1) throw new InsufficientSeatsError(1, available);
  }

  changeSeats(noOfSeats: number, usage: SeatUsage): void {
    assertPositiveSeatCount(noOfSeats);
    assertSeatsCoverUsage(this.orgId, noOfSeats, usage);
    this.noOfSeats = noOfSeats;
  }

  /** Renewals follow the new start. */
  override moveStart(startsAt: Date): void {
    super.moveStart(startsAt);
    this.renewalCycleAnchor = startsAt;
  }

  override nextRenewalDate(now = new Date()): Date {
    return now >= this.startsAt && this.cancelledAt
      ? this.cancellationAccessEnd(this.cancelledAt)
      : super.nextRenewalDate(now);
  }

  /** Also keeps the price the seats were sold at. */
  override continueFrom(previous: Subscription): void {
    super.continueFrom(previous);
    if (previous instanceof SeatBasedSubscription) {
      this.pricePerSeat = previous.pricePerSeat;
    }
  }

  protected paidPeriodEnd(date: Date): Date {
    return getNextDate({
      anchorDate: this.renewalCycleAnchor,
      targetDate: date,
      cycle: this.renewalCycle,
    });
  }
}
