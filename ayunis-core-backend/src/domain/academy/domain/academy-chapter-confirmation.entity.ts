import type { UUID } from 'crypto';
import { randomUUID } from 'crypto';
import { AcademyCompletion } from './academy-completion.entity';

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
}
