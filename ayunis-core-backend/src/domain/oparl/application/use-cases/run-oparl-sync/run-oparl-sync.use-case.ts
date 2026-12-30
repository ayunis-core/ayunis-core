import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import type { OparlListingOutcome } from 'src/domain/oparl/domain/oparl-reconciliation';
import type { OparlSystem } from 'src/domain/oparl/domain/oparl-system.entity';
import {
  OparlSyncRunStatus,
  type OparlSyncRun,
} from 'src/domain/oparl/domain/oparl-sync-run.entity';
import type { OparlSyncProgress } from 'src/domain/oparl/application/models/oparl-sync-progress.model';
import { OparlMirrorRepository } from 'src/domain/oparl/application/ports/oparl-mirror.repository.port';
import { OparlSyncJobsPort } from 'src/domain/oparl/application/ports/oparl-sync-jobs.port';
import { OparlSyncRunsRepository } from 'src/domain/oparl/application/ports/oparl-sync-runs.repository.port';
import { OparlSystemsRepository } from 'src/domain/oparl/application/ports/oparl-systems.repository.port';
import {
  OparlSyncInterruptedError,
  UnexpectedOparlError,
} from 'src/domain/oparl/application/oparl.errors';
import { OparlSyncService } from 'src/domain/oparl/application/services/oparl-sync.service';
import { RunOparlSyncCommand } from './run-oparl-sync.command';

/**
 * One sync run of a system, without a user: an initial import, a delta or
 * a full reconciliation as the system's schedule has it. Resumes a run its
 * progress names, if that run is still running. A failure is recorded on
 * the run and the system (shown in the catalog) and schedules the next
 * attempt; it is not thrown. A shutdown leaves the run running, to be
 * resumed (`OparlSyncInterruptedError`). A finished run queues the
 * system's document job.
 */
@Injectable()
export class RunOparlSyncUseCase {
  private readonly logger = new Logger(RunOparlSyncUseCase.name);

  constructor(
    private readonly systems: OparlSystemsRepository,
    private readonly runs: OparlSyncRunsRepository,
    private readonly mirror: OparlMirrorRepository,
    private readonly syncService: OparlSyncService,
    private readonly jobs: OparlSyncJobsPort,
  ) {}

  @HandleUnexpectedErrors(UnexpectedOparlError)
  async execute(command: RunOparlSyncCommand): Promise<void> {
    const system = await this.systems.findById(command.systemId);
    if (!system) return;
    const { run, progress } = await this.startOrResume(system, command);
    this.logger.log(
      { systemId: system.id, runId: run.id, kind: run.kind },
      'Syncing OParl system',
    );
    try {
      const listing = await this.syncService.sync({
        system,
        run,
        progress,
        saveProgress: command.saveProgress,
        signal: command.signal,
      });
      await this.finish(system, run, listing);
    } catch (error) {
      if (error instanceof OparlSyncInterruptedError) throw error;
      this.logger.error(
        { systemId: system.id, runId: run.id, err: error as Error },
        'OParl sync failed',
      );
      run.fail((error as Error).message, new Date());
      await this.close(system, run);
    }
  }

  private async startOrResume(
    system: OparlSystem,
    command: RunOparlSyncCommand,
  ): Promise<{ run: OparlSyncRun; progress: OparlSyncProgress }> {
    const resumed = command.progress
      ? await this.runs.findById(command.progress.runId)
      : null;
    if (
      command.progress &&
      resumed?.systemId === system.id &&
      resumed.status === OparlSyncRunStatus.RUNNING
    ) {
      resumed.resumeWith(command.progress.stats);
      return { run: resumed, progress: command.progress };
    }
    const run = system.planRun(new Date());
    await this.runs.create(run);
    const abandoned = await this.runs.failRunning(
      system.id,
      run.id,
      'Interrupted before it finished',
      new Date(),
    );
    await this.mirror.forgetListed(abandoned);
    const progress: OparlSyncProgress = { runId: run.id, cursors: {} };
    await command.saveProgress(progress);
    return { run, progress };
  }

  private async finish(
    system: OparlSystem,
    run: OparlSyncRun,
    listing: OparlListingOutcome,
  ): Promise<void> {
    const unlisted = run.reconcilesAfter(listing)
      ? await this.mirror.countUnlisted(run.systemId, run.id)
      : [];
    const conclusion = run.conclusionAfter(listing, unlisted);
    if (conclusion.removesUnlisted)
      run.recordDeleted(await this.mirror.deleteUnlisted(run.systemId, run.id));
    run.conclude(conclusion, new Date());
    await this.close(system, run);
  }

  private async close(system: OparlSystem, run: OparlSyncRun): Promise<void> {
    if (run.reconciles) await this.mirror.forgetListed([run.id]);
    await this.runs.update(run);
    system.recordFinishedRun(run, new Date());
    await this.systems.updateSyncState(system);
    await this.queueDocuments(system);
  }

  /** Even a failed run may have mirrored files. Not queued: the next run queues it. */
  private async queueDocuments(system: OparlSystem): Promise<void> {
    try {
      await this.jobs.enqueueDocuments([system.id]);
    } catch (error) {
      this.logger.warn(
        { systemId: system.id, err: error as Error },
        'Could not queue the OParl document job',
      );
    }
  }
}
