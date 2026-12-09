import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { FailedSourcesDeletedEvent } from 'src/domain/sources/application/events/failed-sources-deleted.event';
import { SourceRepository } from 'src/domain/sources/application/ports/source.repository';
import { DeleteSourceCommand } from './delete-source.command';
import { DeleteContentUseCase } from 'src/domain/rag/indexers/application/use-cases/delete-content/delete-content.use-case';
import { DeleteContentCommand } from 'src/domain/rag/indexers/application/use-cases/delete-content/delete-content.command';
import { CleanupSourceProcessingUseCase } from 'src/domain/sources/application/use-cases/cleanup-source-processing/cleanup-source-processing.use-case';
import { CleanupSourceProcessingCommand } from 'src/domain/sources/application/use-cases/cleanup-source-processing/cleanup-source-processing.command';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';
import { ApplicationError } from 'src/common/errors/base.error';
import { UnexpectedSourceError } from 'src/domain/sources/application/sources.errors';
import { Transactional, TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterTypeOrm } from '@nestjs-cls/transactional-adapter-typeorm';

@Injectable()
export class DeleteSourceUseCase {
  private readonly logger = new Logger(DeleteSourceUseCase.name);

  constructor(
    private readonly deleteContentUseCase: DeleteContentUseCase,
    private readonly sourceRepository: SourceRepository,
    private readonly cleanupSourceProcessingUseCase: CleanupSourceProcessingUseCase,
    private readonly txHost: TransactionHost<TransactionalAdapterTypeOrm>,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async execute(command: DeleteSourceCommand): Promise<void> {
    this.logger.debug({ sourceId: command.sourceId }, 'Deleting source');
    // The original is released only after the row delete is committed: a
    // rolled-back delete must not lose the file its surviving source still
    // points at. When a caller holds the transaction, commit happens after
    // this returns, so the original is left to the nightly
    // unreferenced-originals sweep instead.
    const releaseNow = !this.txHost.isTransactionActive();
    try {
      const storageKey = await this.deleteRecords(command);
      if (releaseNow && storageKey !== null) {
        await this.cleanupSourceProcessingUseCase.execute(
          new CleanupSourceProcessingCommand([], command.orgId, [storageKey]),
        );
      }

      this.logger.debug(
        { sourceId: command.sourceId },
        'Successfully deleted source and indexed content',
      );
    } catch (error) {
      if (error instanceof ApplicationError) {
        throw error;
      }
      this.logger.error(
        {
          err: error as Error,
        },
        'Error deleting source',
      );
      throw new UnexpectedSourceError('Error deleting source', {
        error: error as Error,
      });
    }
  }

  /** Returns the deleted source's storage key, if it had an uploaded original. */
  @Transactional()
  private async deleteRecords(
    command: DeleteSourceCommand,
  ): Promise<string | null> {
    if (!(await this.sourceRepository.lockForDeletion(command.sourceId))) {
      return null;
    }
    const source = await this.sourceRepository.findById(command.sourceId);

    if (source?.status === SourceStatus.PROCESSING) {
      await this.cleanupSourceProcessingUseCase.execute(
        new CleanupSourceProcessingCommand([command.sourceId], command.orgId),
      );
    }

    // Delete indexed content first
    await this.deleteContentUseCase.execute(
      new DeleteContentCommand({ documentId: command.sourceId }),
    );
    await this.sourceRepository.delete(command.sourceId);
    if (source?.status === SourceStatus.FAILED)
      await this.eventEmitter.emitAsync(
        FailedSourcesDeletedEvent.EVENT_NAME,
        new FailedSourcesDeletedEvent([command.sourceId]),
      );
    return source?.storageKey ?? null;
  }
}
