import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';

/**
 * How long a KI-Schulung nach EU AI Act completion stays valid. Orgs that
 * require annual renewal gate on this window; orgs that require Academy completion
 * only once ignore it.
 *
 * Academy owns the period; the certificate reporting query also imports it
 * so SQL and application calculations use the same policy. Calendar-rule
 * changes must also update academy-access reporting SQL; its integration
 * tests compare SQL expiry with `AcademyCompletion.expiryOf`. Run the local timezone parity
 * check in Academy Access's SUMMARY.md when changing expiry or timestamp handling.
 */
export const ACADEMY_COMPLETION_VALIDITY_MONTHS = 12;

/**
 * A learner's whole-academy completion snapshot. One row per user, stamped when
 * every configured chapter has a valid confirmation. `completedAt` is only
 * ever (re)written on full completion — it is never cleared or recomputed by
 * content changes, so adding a chapter never revokes an existing completion.
 */
export class AcademyCompletion {
  public readonly id: UUID;
  public readonly userId: UUID;
  public readonly completedAt: Date;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  constructor(params: {
    id?: UUID;
    userId: UUID;
    completedAt: Date;
    createdAt?: Date;
    updatedAt?: Date;
  }) {
    this.id = params.id ?? randomUUID();
    this.userId = params.userId;
    this.completedAt = params.completedAt;
    this.createdAt = params.createdAt ?? new Date();
    this.updatedAt = params.updatedAt ?? new Date();
  }

  expiresAt(): Date {
    return AcademyCompletion.expiryOf(this.completedAt);
  }

  /**
   * `start` shifted forward by the validity period, clamping to the last
   * day of the target month so 29 Feb + 12 months lands on 28 Feb rather than
   * rolling over into March.
   */
  static expiryOf(start: Date): Date {
    const expiresAt = new Date(start.getTime());
    const dayOfMonth = expiresAt.getUTCDate();
    expiresAt.setUTCDate(1);
    expiresAt.setUTCMonth(
      expiresAt.getUTCMonth() + ACADEMY_COMPLETION_VALIDITY_MONTHS,
    );
    expiresAt.setUTCDate(Math.min(dayOfMonth, daysInMonthOf(expiresAt)));
    return expiresAt;
  }
}

function daysInMonthOf(date: Date): number {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
  ).getUTCDate();
}
