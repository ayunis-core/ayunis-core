import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { UnexpectedAcademyError } from 'src/domain/academy/application/academy.errors';
import { AcademyExternalTrainingRepository } from 'src/domain/academy/application/ports/academy-external-training.repository.port';
import {
  ExternalTrainingDayRejection,
  externalTrainingDayRejection,
} from 'src/domain/academy/application/util/external-training-day.util';
import { AcademyExternalTraining } from 'src/domain/academy/domain/academy-external-training.entity';
import { SetExternalTrainingsCommand } from './set-external-trainings.command';

export enum SetExternalTrainingsOutcome {
  RECORDED = 'recorded',
  UNCHANGED = 'unchanged',
  DATE_IN_FUTURE = 'date_in_future',
  DATE_OUTSIDE_VALIDITY = 'date_outside_validity',
}

const REJECTED = {
  [ExternalTrainingDayRejection.IN_FUTURE]:
    SetExternalTrainingsOutcome.DATE_IN_FUTURE,
  [ExternalTrainingDayRejection.OUTSIDE_VALIDITY]:
    SetExternalTrainingsOutcome.DATE_OUTSIDE_VALIDITY,
};

/**
 * Records external trainings for several members in one statement, under the
 * same day rules as `SetExternalTrainingUseCase`. A rejected entry is reported
 * and the others are still written; the write itself is all or nothing, and
 * each outcome says what that statement wrote. The caller decides who may do
 * this and for whom.
 */
@Injectable()
export class SetExternalTrainingsUseCase {
  private readonly logger = new Logger(SetExternalTrainingsUseCase.name);

  constructor(
    private readonly externalTrainingRepository: AcademyExternalTrainingRepository,
  ) {}

  @HandleUnexpectedErrors(UnexpectedAcademyError)
  async execute(
    command: SetExternalTrainingsCommand,
  ): Promise<SetExternalTrainingsOutcome[]> {
    const { recordedByUserId, entries } = command;
    this.logger.log(
      { recordedByUserId, entryCount: entries.length },
      'Setting external academy trainings',
    );

    const now = new Date();
    const checked = entries.map(({ userId, completedOn }) => {
      const completedAt = AcademyExternalTraining.startOf(completedOn);
      return {
        userId,
        completedAt,
        rejection: externalTrainingDayRejection(completedAt, now),
      };
    });

    const written =
      await this.externalTrainingRepository.upsertManyWhenDayDiffers(
        checked
          .filter(({ rejection }) => rejection === null)
          .map(
            ({ userId, completedAt }) =>
              new AcademyExternalTraining({
                userId,
                completedAt,
                recordedByUserId,
              }),
          ),
      );

    return checked.map(({ userId, rejection }) => {
      if (rejection) return REJECTED[rejection];
      return written.has(userId)
        ? SetExternalTrainingsOutcome.RECORDED
        : SetExternalTrainingsOutcome.UNCHANGED;
    });
  }
}
