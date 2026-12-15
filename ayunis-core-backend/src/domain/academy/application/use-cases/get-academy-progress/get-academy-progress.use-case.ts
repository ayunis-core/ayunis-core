import { Injectable, Logger } from '@nestjs/common';
import type { UUID } from 'crypto';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { AcademyChapterConfirmationRepository } from 'src/domain/academy/application/ports/academy-chapter-confirmation.repository.port';
import { AcademyCompletionRepository } from 'src/domain/academy/application/ports/academy-completion.repository.port';
import { AcademyCompletion } from 'src/domain/academy/domain/academy-completion.entity';
import { toAcademyCompletionView } from 'src/domain/academy/application/util/academy-completion-view.util';
import { AcademyExternalTraining } from 'src/domain/academy/domain/academy-external-training.entity';
import type { CalendarDay } from 'src/common/types/calendar-day';
import { AcademyModuleViewTimeRepository } from 'src/domain/academy/application/ports/academy-module-view-time.repository.port';
import { GetAcademyMinimumModuleSecondsUseCase } from 'src/iam/platform-config/application/use-cases/get-academy-minimum-module-seconds/get-academy-minimum-module-seconds.use-case';
import { UnexpectedAcademyError } from 'src/domain/academy/application/academy.errors';
import { isConfirmationReplayable } from 'src/domain/academy/application/util/confirmation-replay.util';
import { GetAcademyProgressQuery } from './get-academy-progress.query';

export interface ChapterProgressView {
  readonly chapterId: UUID;
  readonly confirmed: boolean;
  readonly confirmationValid: boolean;
  readonly confirmedAt: Date;
  readonly replayable: boolean;
}

export interface CourseModuleProgressView {
  readonly courseModuleId: UUID;
  readonly visibleSeconds: number;
}

export interface AcademyProgressView {
  readonly chapters: ChapterProgressView[];
  readonly academyCompletedAt: Date | null;
  readonly academyCompletionExpiresAt: Date | null;
  /** The day of a recorded external training, which stands beside the Academy's own completion. */
  readonly externalTrainingCompletedOn: CalendarDay | null;
  /** The newer of the two above: what chat access and its expiry follow. */
  readonly trainingCompletedAt: Date | null;
  readonly trainingExpiresAt: Date | null;
  readonly trainingIsExternal: boolean;
  readonly courseModules: CourseModuleProgressView[];
  readonly minimumModuleSeconds: number;
}

@Injectable()
export class GetAcademyProgressUseCase {
  private readonly logger = new Logger(GetAcademyProgressUseCase.name);

  constructor(
    private readonly confirmationRepository: AcademyChapterConfirmationRepository,
    private readonly completionRepository: AcademyCompletionRepository,
    private readonly viewTimeRepository: AcademyModuleViewTimeRepository,
    private readonly getMinimumModuleSeconds: GetAcademyMinimumModuleSecondsUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedAcademyError)
  async execute(query: GetAcademyProgressQuery): Promise<AcademyProgressView> {
    this.logger.log({ userId: query.userId }, 'Getting academy progress');
    const [confirmations, trainingDates, viewTimes, minimumModuleSeconds] =
      await Promise.all([
        this.confirmationRepository.findAllByUser(query.userId),
        this.completionRepository.findTrainingDatesByUser(query.userId),
        this.viewTimeRepository.findAllByUser(query.userId),
        this.getMinimumModuleSeconds.execute(),
      ]);
    const { academyCompletedAt, externalTrainingCompletedAt } = trainingDates;
    const training = toAcademyCompletionView(trainingDates);
    const now = new Date();
    return {
      chapters: confirmations.map((confirmation) => ({
        chapterId: confirmation.chapterId,
        confirmed: true,
        confirmationValid: confirmation.isWithinValidity(now),
        confirmedAt: confirmation.confirmedAt,
        replayable: isConfirmationReplayable(confirmation.confirmedAt, now),
      })),
      academyCompletedAt,
      academyCompletionExpiresAt: academyCompletedAt
        ? AcademyCompletion.expiryOf(academyCompletedAt)
        : null,
      externalTrainingCompletedOn: externalTrainingCompletedAt
        ? AcademyExternalTraining.dayOf(externalTrainingCompletedAt)
        : null,
      trainingCompletedAt: training.completedAt,
      trainingExpiresAt: training.expiresAt,
      trainingIsExternal: training.isExternal,
      courseModules: viewTimes.map((viewTime) => ({
        courseModuleId: viewTime.courseModuleId,
        visibleSeconds: viewTime.visibleSeconds,
      })),
      minimumModuleSeconds,
    };
  }
}
