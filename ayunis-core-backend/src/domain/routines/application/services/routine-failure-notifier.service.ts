import { Inject, Injectable, Logger } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import type { UUID } from 'crypto';
import { appConfig } from 'src/config/app.config';
import { NotifyUserCommand } from 'src/domain/notifications/application/use-cases/notify-user/notify-user.command';
import { NotifyUserUseCase } from 'src/domain/notifications/application/use-cases/notify-user/notify-user.use-case';
import { NotificationSubject } from 'src/domain/notifications/domain/notification-subject.enum';
import type { Routine } from 'src/domain/routines/domain/routine.entity';
import { routineFailureNotification } from 'src/domain/routines/domain/routine-failure-notification';

export interface RoutineFailure {
  routine: Pick<Routine, 'id' | 'userId' | 'orgId' | 'name'>;
  failureReason: string;
  /** This failure paused the routine. */
  paused: boolean;
  /** The thread of the failed run, if it got that far. */
  routineThreadId: UUID | null;
}

/** Tells a routine's owner in their inbox that a run failed. */
@Injectable()
export class RoutineFailureNotifier {
  private readonly logger = new Logger(RoutineFailureNotifier.name);

  constructor(
    private readonly notifyUserUseCase: NotifyUserUseCase,
    @Inject(appConfig.KEY)
    private readonly app: ConfigType<typeof appConfig>,
  ) {}

  /**
   * Best effort: the failure is already recorded on the routine, and a
   * notification that cannot be posted must not fail the run's bookkeeping.
   */
  async notify(failure: RoutineFailure): Promise<void> {
    const { routine } = failure;
    const text = routineFailureNotification({
      routineName: routine.name,
      failureReason: failure.failureReason,
      paused: failure.paused,
      hasRoutineThread: failure.routineThreadId !== null,
      routinesUrl: `${this.app.frontend.baseUrl}/routines`,
    });
    try {
      await this.notifyUserUseCase.execute(
        new NotifyUserCommand({
          userId: routine.userId,
          orgId: routine.orgId,
          subject: {
            kind: NotificationSubject.ROUTINE,
            routineId: routine.id,
            routineThreadId: failure.routineThreadId,
            failed: true,
          },
          ...text,
        }),
      );
    } catch (error) {
      this.logger.error(
        { routineId: routine.id, err: error as Error },
        'Could not post the routine failure notification',
      );
    }
  }
}
