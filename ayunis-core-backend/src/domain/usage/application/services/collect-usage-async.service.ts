import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { RunUsageCollectionEvent } from 'src/domain/usage/application/events/run-usage-collection.event';
import type {
  RunUsageCollectionOutcome,
  RunUsageExecutionPath,
} from 'src/domain/usage/application/events/run-usage-collection.event';
import { ConsumptionRecordedEvent } from 'src/domain/usage/application/events/consumption-recorded.event';
import { CollectUsageCommand } from 'src/domain/usage/application/use-cases/collect-usage/collect-usage.command';
import { CollectUsageUseCase } from 'src/domain/usage/application/use-cases/collect-usage/collect-usage.use-case';
import type { Usage } from 'src/domain/usage/domain/usage.entity';

/**
 * Collects usage fire-and-forget by default. Critical callers may await
 * persistence while event delivery remains best-effort.
 */
@Injectable()
export class CollectUsageAsyncService {
  private readonly logger = new Logger(CollectUsageAsyncService.name);

  constructor(
    private readonly collectUsageUseCase: CollectUsageUseCase,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  collect(
    command: CollectUsageCommand,
    executionPath?: RunUsageExecutionPath,
  ): void {
    void this.persist(command, executionPath).catch(() => undefined);
  }

  collectCritical(
    command: CollectUsageCommand,
    executionPath?: RunUsageExecutionPath,
  ): Promise<void> {
    return this.persist(command, executionPath);
  }

  private async persist(
    command: CollectUsageCommand,
    executionPath?: RunUsageExecutionPath,
  ): Promise<void> {
    let usage: Usage;
    try {
      usage = await this.collectUsageUseCase.execute(command);
    } catch (error) {
      this.handlePersistenceFailure(error, executionPath);
      throw error;
    }

    await this.emitConsumptionRecorded(usage);
    this.emitRunUsageCollection(executionPath, 'success');
  }

  private handlePersistenceFailure(
    error: unknown,
    executionPath?: RunUsageExecutionPath,
  ): void {
    this.logger.warn(
      { err: error as Error, execution_path: executionPath },
      'Usage collection failed',
    );
    this.emitRunUsageCollection(executionPath, 'error');
  }

  private emitRunUsageCollection(
    executionPath: RunUsageExecutionPath | undefined,
    outcome: RunUsageCollectionOutcome,
  ): void {
    if (!executionPath) return;
    try {
      void this.eventEmitter
        .emitAsync(
          RunUsageCollectionEvent.EVENT_NAME,
          new RunUsageCollectionEvent(executionPath, outcome),
        )
        .catch((error: unknown) => this.logRunUsageEventFailure(error));
    } catch (error) {
      this.logRunUsageEventFailure(error);
    }
  }

  private logRunUsageEventFailure(error: unknown): void {
    this.logger.error(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      'Failed to emit RunUsageCollectionEvent',
    );
  }

  private async emitConsumptionRecorded(usage: Usage): Promise<void> {
    try {
      await this.eventEmitter.emitAsync(
        ConsumptionRecordedEvent.EVENT_NAME,
        new ConsumptionRecordedEvent(usage),
      );
    } catch (error) {
      this.logger.error(
        { error: error instanceof Error ? error.message : 'Unknown error' },
        'Failed to emit ConsumptionRecordedEvent',
      );
    }
  }
}
