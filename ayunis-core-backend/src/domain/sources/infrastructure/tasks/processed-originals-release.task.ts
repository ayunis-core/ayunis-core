import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { ReleaseProcessedOriginalsUseCase } from 'src/domain/sources/application/use-cases/release-processed-originals/release-processed-originals.use-case';

/**
 * Hourly, except at night: a backup that reads the object storage fails on
 * files that disappear while it runs.
 */
@Injectable()
export class ProcessedOriginalsReleaseTask {
  private readonly logger = new Logger(ProcessedOriginalsReleaseTask.name);

  private isRunning = false;

  constructor(
    private readonly releaseProcessedOriginals: ReleaseProcessedOriginalsUseCase,
  ) {}

  @Cron('15 7-23 * * *')
  async handleRelease(): Promise<void> {
    if (this.isRunning) {
      this.logger.warn('Processed originals release already running');
      return;
    }
    this.isRunning = true;
    try {
      const released = await this.releaseProcessedOriginals.execute();
      this.logger.log({ released }, 'Processed originals release done');
    } catch (error) {
      this.logger.error(
        { err: error as Error },
        'Processed originals release failed',
      );
    } finally {
      this.isRunning = false;
    }
  }
}
