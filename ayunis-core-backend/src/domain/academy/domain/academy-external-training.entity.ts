import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import { CalendarDay } from 'src/common/types/calendar-day';
import { AcademyCompletion } from './academy-completion.entity';

export enum ExternalTrainingDayRejection {
  IN_FUTURE = 'in_future',
  OUTSIDE_VALIDITY = 'outside_validity',
}

/**
 * A training a member completed outside the Academy, as an org admin recorded
 * it. One row per user. It stands beside the member's own `AcademyCompletion`
 * and never replaces it, so removing it leaves whatever the member earned in
 * the Academy exactly as it was.
 */
export class AcademyExternalTraining {
  public readonly id: UUID;
  public readonly userId: UUID;
  /**
   * Midnight UTC of the recorded day. UTC, not a customer's time zone, so the
   * day reads back the same for everyone; the price is that "today" and the
   * end of validity turn over an hour or two after midnight in Germany.
   */
  public readonly completedAt: Date;
  /** Null once the recording admin's account is gone. */
  public readonly recordedByUserId: UUID | null;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  constructor(params: {
    id?: UUID;
    userId: UUID;
    completedAt: Date;
    recordedByUserId: UUID | null;
    createdAt?: Date;
    updatedAt?: Date;
  }) {
    this.id = params.id ?? randomUUID();
    this.userId = params.userId;
    this.completedAt = params.completedAt;
    this.recordedByUserId = params.recordedByUserId;
    this.createdAt = params.createdAt ?? new Date();
    this.updatedAt = params.updatedAt ?? new Date();
  }

  static startOf(day: CalendarDay): Date {
    return day.startIn('UTC');
  }

  static dayOf(completedAt: Date): CalendarDay {
    return CalendarDay.ofInstant(completedAt, 'UTC');
  }

  expiresAt(): Date {
    return AcademyCompletion.expiryOf(this.completedAt);
  }

  /** Why this training cannot be recorded at `now`, if at all. */
  rejectionAt(now: Date): ExternalTrainingDayRejection | null {
    if (this.completedAt.getTime() > now.getTime()) {
      return ExternalTrainingDayRejection.IN_FUTURE;
    }
    if (this.expiresAt().getTime() <= now.getTime()) {
      return ExternalTrainingDayRejection.OUTSIDE_VALIDITY;
    }
    return null;
  }
}
