import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { checkIn } from '@appsignal/nodejs';
import { DeleteExpiredInvitesUseCase } from 'src/iam/invites/application/use-cases/delete-expired-invites/delete-expired-invites.use-case';

/**
 * Nightly job that deletes unaccepted invites 30 days after they expired. Runs
 * at 5 AM. The deletion concept names this job and its schedule, so keep it in
 * sync when changing either.
 */
@Injectable()
export class ExpiredInvitesCleanupTask {
  private readonly logger = new Logger(ExpiredInvitesCleanupTask.name);

  private isRunning = false;

  constructor(
    private readonly deleteExpiredInvitesUseCase: DeleteExpiredInvitesUseCase,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_5AM)
  async handleCleanup(): Promise<void> {
    if (this.isRunning) {
      this.logger.warn(
        'Expired invites cleanup already running, skipping this execution',
      );
      return;
    }

    this.isRunning = true;
    this.logger.log('Starting scheduled expired invites cleanup');

    try {
      await checkIn.cron('expired_invites_cleanup', async () => {
        const deleted = await this.deleteExpiredInvitesUseCase.execute();
        this.logger.log(
          { deleted },
          'Scheduled expired invites cleanup completed',
        );
      });
    } catch (error) {
      this.logger.error(
        { err: error as Error },
        'Scheduled expired invites cleanup failed',
      );
    } finally {
      this.isRunning = false;
    }
  }
}
