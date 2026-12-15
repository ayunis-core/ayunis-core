import { AcademyCompletion } from 'src/domain/academy/domain/academy-completion.entity';
import type { AcademyCompletionView } from 'src/domain/academy/domain/academy-completion-view';
import type { AcademyTrainingDates } from 'src/domain/academy/application/models/academy-training-dates.model';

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
