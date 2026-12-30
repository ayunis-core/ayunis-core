import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import { AcademyCompletion } from './academy-completion.entity';

// Completing the academy clears page time, so a retried final confirmation
// (lost response, double submit) would otherwise fail the minimum-time check.
// Renewals happen months later and still need the time again.
const CONFIRMATION_REPLAY_WINDOW_MS = 5 * 60 * 1000;

export class AcademyChapterConfirmation {
  public readonly id: UUID;
  public readonly userId: UUID;
  public readonly chapterId: UUID;
  public readonly confirmedAt: Date;

  constructor(params: {
    id?: UUID;
    userId: UUID;
    chapterId: UUID;
    confirmedAt: Date;
  }) {
    this.id = params.id ?? randomUUID();
    this.userId = params.userId;
    this.chapterId = params.chapterId;
    this.confirmedAt = params.confirmedAt;
  }

  /**
   * Whether the confirmation still counts toward earning a completion.
   * Renewal requires reconfirming the whole academy; an aged-out confirmation no
   * longer contributes to a fresh completion.
   */
  isWithinValidity(now: Date): boolean {
    return (
      AcademyCompletion.expiryOf(this.confirmedAt).getTime() > now.getTime()
    );
  }

  isReplayable(now: Date): boolean {
    return (
      now.getTime() - this.confirmedAt.getTime() < CONFIRMATION_REPLAY_WINDOW_MS
    );
  }
}
