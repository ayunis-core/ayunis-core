import type { UUID } from 'crypto';
import type { AcademyChapterConfirmation } from './academy-chapter-confirmation.entity';
import type { AcademyCompletion } from './academy-completion.entity';

export interface CompletionEvaluation {
  readonly completed: boolean;
  /** Whether a new completion has to be recorded. */
  readonly startsNewCycle: boolean;
  /** The completion that counts from now on; an incomplete renewal keeps the previous one. */
  readonly completedAt: Date | null;
}

/**
 * The academy is completed once every chapter has a valid confirmation. A new
 * cycle needs all of them to be newer than the last completion, so
 * reconfirming one chapter does not extend it.
 */
export function evaluateCompletion(
  chapterIds: UUID[],
  confirmations: AcademyChapterConfirmation[],
  completion: AcademyCompletion | null,
  now: Date,
): CompletionEvaluation {
  const validConfirmations = new Map(
    confirmations
      .filter((confirmation) => confirmation.isWithinValidity(now))
      .map((confirmation) => [confirmation.chapterId, confirmation]),
  );
  const counted = chapterIds
    .map((chapterId) => validConfirmations.get(chapterId))
    .filter((confirmation) => confirmation !== undefined);

  const completed =
    chapterIds.length > 0 && counted.length === chapterIds.length;
  const startsNewCycle =
    completed &&
    (!completion ||
      counted.every(
        ({ confirmedAt }) =>
          confirmedAt.getTime() > completion.completedAt.getTime(),
      ));
  return {
    completed,
    startsNewCycle,
    completedAt: startsNewCycle ? now : (completion?.completedAt ?? null),
  };
}
