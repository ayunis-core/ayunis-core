import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { RecordingSummaryRepository } from 'src/domain/recordings/application/ports/recording-summary.repository.port';
import { UnexpectedRecordingError } from 'src/domain/recordings/application/recordings.errors';
import { RecordingSummaryScheduler } from 'src/domain/recordings/application/services/recording-summary-scheduler.service';
import { StartRecordingSummaryCommand } from './start-recording-summary.command';

/**
 * Queues the jobs of the runs that waited for the transcript, each billed to
 * the user who requested it, or to the organization when that user was
 * deleted meanwhile.
 */
@Injectable()
export class StartRecordingSummaryUseCase {
  private readonly logger = new Logger(StartRecordingSummaryUseCase.name);

  constructor(
    private readonly summaries: RecordingSummaryRepository,
    private readonly scheduler: RecordingSummaryScheduler,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRecordingError)
  async execute(command: StartRecordingSummaryCommand): Promise<void> {
    this.logger.log(
      { audioSourceId: command.audioSourceId },
      'Starting recording summary',
    );
    const summaries = await this.summaries.findPendingForAudio(
      command.audioSourceId,
    );
    if (summaries.length === 0) {
      this.logger.log(
        { audioSourceId: command.audioSourceId },
        'No recording summary waits for this transcript, skipping',
      );
      return;
    }
    for (const summary of summaries) {
      await this.scheduler.schedule(
        summary,
        command.orgId,
        summary.triggeredByUserId,
      );
    }
  }
}
