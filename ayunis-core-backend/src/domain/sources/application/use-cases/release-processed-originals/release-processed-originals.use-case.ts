import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { SourceRepository } from 'src/domain/sources/application/ports/source.repository.port';
import { UnexpectedSourceError } from 'src/domain/sources/application/sources.errors';
import { CleanupSourceProcessingCommand } from 'src/domain/sources/application/use-cases/cleanup-source-processing/cleanup-source-processing.command';
import { CleanupSourceProcessingUseCase } from 'src/domain/sources/application/use-cases/cleanup-source-processing/cleanup-source-processing.use-case';
import { CHAT_ORIGINAL_RETENTION_MS } from 'src/domain/sources/domain/upload/source-upload.constants';

const BATCH_SIZE = 500;

/**
 * Deletes originals that processing no longer needs. The sources forget a
 * file before it is removed, so a failed removal leaves an unreferenced
 * object to the unreferenced-originals sweep instead of a dangling key.
 */
@Injectable()
export class ReleaseProcessedOriginalsUseCase {
  private readonly logger = new Logger(ReleaseProcessedOriginalsUseCase.name);

  constructor(
    private readonly sourceRepository: SourceRepository,
    private readonly cleanupSourceProcessing: CleanupSourceProcessingUseCase,
  ) {}

  /** Returns how many originals were released. */
  @HandleUnexpectedErrors(UnexpectedSourceError)
  async execute(now: Date = new Date()): Promise<number> {
    this.logger.log('Releasing processed originals');
    const chatUploadsBefore = new Date(
      now.getTime() - CHAT_ORIGINAL_RETENTION_MS,
    );
    let released = 0;
    let batch: string[];
    do {
      batch = await this.sourceRepository.forgetProcessedOriginals(
        chatUploadsBefore,
        BATCH_SIZE,
      );
      await this.cleanupSourceProcessing.execute(
        new CleanupSourceProcessingCommand([], null, batch),
      );
      released += batch.length;
    } while (batch.length > 0);
    return released;
  }
}
