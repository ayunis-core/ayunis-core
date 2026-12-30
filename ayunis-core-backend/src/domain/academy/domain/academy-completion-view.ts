import { AcademyCompletion } from './academy-completion.entity';

/** When a member completed the training in the Academy and externally; null where they did not. */
export interface AcademyTrainingDates {
  readonly academyCompletedAt: Date | null;
  readonly externalTrainingCompletedAt: Date | null;
}

/**
 * What the academy tells other modules about a member's training: the newer of
 * their own Academy completion and a recorded external training, with the
 * validity period already applied, so no consumer has to know the period or
 * that there are two records.
 */
export interface AcademyCompletionView {
  readonly completedAt: Date | null;
  readonly expiresAt: Date | null;
  /** True when `completedAt` is the external training, not the Academy completion. */
  readonly isExternal: boolean;
}

/**
 * The one place the two training records become the published view.
 *
 * Deriving `expiresAt` here rather than in a Postgres generated column keeps the
 * validity period in a single language: the column form has to repeat the
 * period in SQL while confirmation validity still needs it in TypeScript, and
 * TypeORM records generated columns in `typeorm_metadata` keyed by database
 * name, which reports phantom drift in any environment whose database is not
 * named the same as the one the migration was generated against.
 */
export function toAcademyCompletionView({
  academyCompletedAt,
  externalTrainingCompletedAt,
}: AcademyTrainingDates): AcademyCompletionView {
  const externalIsNewer =
    externalTrainingCompletedAt !== null &&
    (academyCompletedAt === null ||
      externalTrainingCompletedAt.getTime() > academyCompletedAt.getTime());
  const completedAt = externalIsNewer
    ? externalTrainingCompletedAt
    : academyCompletedAt;
  if (completedAt === null) {
    return { completedAt: null, expiresAt: null, isExternal: false };
  }
  return {
    completedAt,
    expiresAt: AcademyCompletion.expiryOf(completedAt),
    isExternal: externalIsNewer,
  };
}
