import type { UUID } from 'crypto';
import type { AcademyExternalTraining } from 'src/domain/academy/domain/academy-external-training.entity';

export abstract class AcademyExternalTrainingRepository {
  /**
   * Records the training unless the member already has one on that day, in one
   * statement, so two admins saving the same day cannot replace each other.
   * False when nothing was written.
   */
  abstract upsertWhenDayDiffers(
    training: AcademyExternalTraining,
  ): Promise<boolean>;
  /**
   * The same for many members in one statement, all or nothing; needs distinct
   * users. Returns the users whose training was written.
   */
  abstract upsertManyWhenDayDiffers(
    trainings: AcademyExternalTraining[],
  ): Promise<Set<UUID>>;
  abstract deleteByUser(userId: UUID): Promise<void>;
}
