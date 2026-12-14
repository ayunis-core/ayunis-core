import type { UUID } from 'crypto';
import type { AcademyCompletion } from 'src/domain/academy/domain/academy-completion.entity';
import type { AcademyTrainingDates } from 'src/domain/academy/application/models/academy-training-dates.model';

export abstract class AcademyCompletionRepository {
  abstract findByUser(userId: UUID): Promise<AcademyCompletion | null>;
  /** Both training records of a member in one round trip, for the chat gate. */
  abstract findTrainingDatesByUser(userId: UUID): Promise<AcademyTrainingDates>;
  abstract upsert(completion: AcademyCompletion): Promise<AcademyCompletion>;
}
