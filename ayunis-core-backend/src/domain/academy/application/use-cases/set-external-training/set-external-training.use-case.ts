import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import {
  ExternalTrainingDateInFutureError,
  ExternalTrainingDateOutsideValidityError,
  UnexpectedAcademyError,
} from 'src/domain/academy/application/academy.errors';
import { AcademyExternalTrainingRepository } from 'src/domain/academy/application/ports/academy-external-training.repository.port';
import {
  ExternalTrainingDayRejection,
  externalTrainingDayRejection,
} from 'src/domain/academy/application/util/external-training-day.util';
import { AcademyExternalTraining } from 'src/domain/academy/domain/academy-external-training.entity';
import { SetExternalTrainingCommand } from './set-external-training.command';

export interface SetExternalTrainingResult {
  /** False when the same day was already on record and nothing was written. */
  readonly changed: boolean;
}

/**
 * Records the day a member completed a training outside the Academy. The
 * caller decides who may do this and for whom; the member's own Academy
 * completion is a separate record this never touches.
 */
@Injectable()
export class SetExternalTrainingUseCase {
  private readonly logger = new Logger(SetExternalTrainingUseCase.name);

  constructor(
    private readonly externalTrainingRepository: AcademyExternalTrainingRepository,
  ) {}

  @HandleUnexpectedErrors(UnexpectedAcademyError)
  async execute(
    command: SetExternalTrainingCommand,
  ): Promise<SetExternalTrainingResult> {
    const { userId, recordedByUserId, completedOn } = command;
    this.logger.log(
      { userId, recordedByUserId },
      'Setting external academy training',
    );

    const now = new Date();
    const training = new AcademyExternalTraining({
      userId,
      completedAt: AcademyExternalTraining.startOf(completedOn),
      recordedByUserId,
    });
    const rejection = externalTrainingDayRejection(training.completedAt, now);
    if (rejection === ExternalTrainingDayRejection.IN_FUTURE) {
      throw new ExternalTrainingDateInFutureError();
    }
    if (rejection === ExternalTrainingDayRejection.OUTSIDE_VALIDITY) {
      throw new ExternalTrainingDateOutsideValidityError();
    }

    const changed =
      await this.externalTrainingRepository.upsertWhenDayDiffers(training);
    return { changed };
  }
}
