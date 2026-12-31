import type { UUID } from 'crypto';
import {
  InsufficientSeatsError,
  InvalidSubscriptionDataError,
  TooManyUsedSeatsError,
} from './subscription.errors';

/** Who takes up seats: users, and open invites that reserve one. */
export interface SeatUsage {
  users: number;
  openInvites: number;
}

export function occupiedSeats({ users, openInvites }: SeatUsage): number {
  return users + openInvites;
}

export function assertSeatsAvailable(
  available: number,
  required: number,
): void {
  if (available < required) {
    throw new InsufficientSeatsError(required, available);
  }
}

export function assertPositiveSeatCount(noOfSeats: number): void {
  if (noOfSeats <= 0) {
    throw new InvalidSubscriptionDataError(
      'Number of seats must be greater than 0',
    );
  }
}

/** A subscription can't have fewer seats than are already taken. */
export function assertSeatsCoverUsage(
  orgId: UUID,
  noOfSeats: number,
  usage: SeatUsage,
): void {
  if (occupiedSeats(usage) > noOfSeats) {
    throw new TooManyUsedSeatsError({ orgId, openInvites: usage.openInvites });
  }
}
