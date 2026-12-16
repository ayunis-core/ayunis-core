import { Injectable, Logger } from '@nestjs/common';
import { DocumentProcessingPort } from 'src/domain/sources/application/ports/document-processing.port';
import { EnqueueDocumentProcessingCommand } from './enqueue-document-processing.command';
import { ApplicationError } from 'src/common/errors/base.error';
import { UnexpectedSourceError } from 'src/domain/sources/application/sources.errors';

@Injectable()
export class EnqueueDocumentProcessingUseCase {
  private readonly logger = new Logger(EnqueueDocumentProcessingUseCase.name);

  constructor(
    private readonly documentProcessingPort: DocumentProcessingPort,
  ) {}

  async execute(command: EnqueueDocumentProcessingCommand): Promise<void> {
    this.logger.debug(
      {
        sourceId: command.sourceId,
        fileName: command.fileName,
      },
      'Enqueuing document processing job',
    );

    try {
      await this.documentProcessingPort.enqueue({
        sourceId: command.sourceId,
        orgId: command.orgId,
        userId: command.userId,
        minioPath: command.minioPath,
        fileName: command.fileName,
        fileType: command.fileType,
        priority: command.priority,
        retainFile: command.retainFile,
        expectedSize: command.expectedSize,
        expectedETag: command.expectedETag,
        ...(command.keepTranscriptSegments && { keepTranscriptSegments: true }),
      });
    } catch (error) {
      if (error instanceof ApplicationError) throw error;
      this.logger.error(
        {
          err: error as Error,
        },
        'Error enqueuing document processing job',
      );
      throw new UnexpectedSourceError(
        'Error enqueuing document processing job',
        { error: error as Error },
      );
    }
  }
}
