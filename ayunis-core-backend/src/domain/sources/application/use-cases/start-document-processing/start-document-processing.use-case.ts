import type { UUID } from 'crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ContextService } from 'src/common/context/services/context.service';
import { ApplicationError } from 'src/common/errors/base.error';
import { buildMinioProcessingPath } from 'src/domain/sources/application/util/minio-processing-file.util';
import { FileSource } from 'src/domain/sources/domain/sources/text-source.entity';
import type { SourceProcessingErrorCode } from 'src/domain/sources/domain/source-processing-error-code.enum';
import { CreateProcessingSourceUseCase } from 'src/domain/sources/application/use-cases/create-processing-source/create-processing-source.use-case';
import { CreateProcessingSourceCommand } from 'src/domain/sources/application/use-cases/create-processing-source/create-processing-source.command';
import { MarkSourceFailedUseCase } from 'src/domain/sources/application/use-cases/mark-source-failed/mark-source-failed.use-case';
import { MarkSourceFailedCommand } from 'src/domain/sources/application/use-cases/mark-source-failed/mark-source-failed.command';
import { EnqueueDocumentProcessingUseCase } from 'src/domain/sources/application/use-cases/enqueue-document-processing/enqueue-document-processing.use-case';
import { EnqueueDocumentProcessingCommand } from 'src/domain/sources/application/use-cases/enqueue-document-processing/enqueue-document-processing.command';
import { UploadOrgObjectUseCase } from 'src/domain/storage/application/use-cases/upload-org-object/upload-org-object.use-case';
import { UploadOrgObjectCommand } from 'src/domain/storage/application/use-cases/upload-org-object/upload-org-object.command';
import { DeleteObjectUseCase } from 'src/domain/storage/application/use-cases/delete-object/delete-object.use-case';
import { DeleteObjectCommand } from 'src/domain/storage/application/use-cases/delete-object/delete-object.command';
import { EmbeddingReadinessService } from 'src/domain/sources/application/services/embedding-readiness.service';
import { PreflightCheckUseCase } from 'src/domain/retrievers/file-retrievers/application/use-cases/preflight-check/preflight-check.use-case';
import { PreflightCheckCommand } from 'src/domain/retrievers/file-retrievers/application/use-cases/preflight-check/preflight-check.command';
import { UnexpectedSourceError } from 'src/domain/sources/application/sources.errors';
import { classifySourceProcessingError } from 'src/domain/sources/application/util/classify-source-processing-error.util';
import { CheckFairUseQuery } from 'src/iam/quotas/application/use-cases/check-fair-use/check-fair-use.query';
import { CheckFairUseUseCase } from 'src/iam/quotas/application/use-cases/check-fair-use/check-fair-use.use-case';
import { StartDocumentProcessingCommand } from './start-document-processing.command';

@Injectable()
export class StartDocumentProcessingUseCase {
  private readonly logger = new Logger(StartDocumentProcessingUseCase.name);

  constructor(
    private readonly createProcessingSourceUseCase: CreateProcessingSourceUseCase,
    private readonly markSourceFailedUseCase: MarkSourceFailedUseCase,
    private readonly uploadOrgObjectUseCase: UploadOrgObjectUseCase,
    private readonly deleteObjectUseCase: DeleteObjectUseCase,
    private readonly enqueueDocumentProcessingUseCase: EnqueueDocumentProcessingUseCase,
    private readonly embeddingReadiness: EmbeddingReadinessService,
    private readonly preflightCheckUseCase: PreflightCheckUseCase,
    private readonly checkFairUse: CheckFairUseUseCase,
    private readonly contextService: ContextService,
  ) {}

  async execute(command: StartDocumentProcessingCommand): Promise<FileSource> {
    const { fileName } = command;
    this.logger.log({ fileName }, 'Starting async document processing');

    try {
      const orgId = this.contextService.get('orgId');
      if (!orgId) throw new Error('orgId is required');
      const userId = this.contextService.get('userId');
      if (!userId) throw new Error('userId is required');

      // The legacy multipart uploads' share of the upload session's check: no
      // price, so refused at a window even when embedding or OCR is free.
      await this.checkFairUse.execute(
        new CheckFairUseQuery({ orgId, userId }, null),
      );
      await this.embeddingReadiness.assertOrgCanEmbed(orgId);

      // OCR would reject an oversized PDF only after the upload round trip —
      // check the page cap here so it fails before any processing starts.
      await this.preflightCheckUseCase.execute(
        new PreflightCheckCommand({
          fileData: command.fileData,
          fileName: command.fileName,
          fileType: command.fileType,
        }),
      );

      const savedSource = await this.createProcessingSourceUseCase.execute(
        new CreateProcessingSourceCommand({
          fileType: command.fileType,
          fileName: command.fileName,
        }),
      );

      // Upload holds no transaction; enqueue takes its own short lifecycle lock.
      const minioPath = buildMinioProcessingPath(
        orgId,
        savedSource.id,
        command.fileName,
      );
      await this.uploadFileOrFail(savedSource, minioPath, command, orgId);
      await this.enqueueOrFail(savedSource, minioPath, orgId, userId, command);

      return savedSource;
    } catch (error) {
      if (error instanceof ApplicationError) {
        throw error;
      }
      this.logger.error(
        {
          err: error as Error,
        },
        'Error starting document processing',
      );
      throw new UnexpectedSourceError('Error starting document processing', {
        error: error as Error,
      });
    }
  }

  private async uploadFileOrFail(
    source: FileSource,
    minioPath: string,
    command: StartDocumentProcessingCommand,
    orgId: UUID,
  ): Promise<void> {
    try {
      await this.uploadOrgObjectUseCase.execute(
        new UploadOrgObjectCommand(orgId, minioPath, command.fileData),
      );
    } catch (error) {
      await this.tryMarkSourceFailed(
        source,
        'Failed to upload file to storage',
        classifySourceProcessingError(error),
      );
      throw error;
    }
  }

  private async enqueueOrFail(
    source: FileSource,
    minioPath: string,
    orgId: UUID,
    userId: UUID,
    command: StartDocumentProcessingCommand,
  ): Promise<void> {
    try {
      await this.enqueueDocumentProcessingUseCase.execute(
        new EnqueueDocumentProcessingCommand({
          sourceId: source.id,
          orgId,
          userId,
          minioPath,
          fileName: command.fileName,
          fileType: command.fileType,
          priority: command.priority,
        }),
      );
    } catch (error) {
      this.logger.error(
        {
          sourceId: source.id,
          err: error as Error,
        },
        'Failed to enqueue document processing job',
      );
      await this.tryMarkSourceFailed(
        source,
        'Failed to enqueue processing job',
      );
      await this.cleanupMinioFile(minioPath);
      throw error;
    }
  }

  private async cleanupMinioFile(minioPath: string): Promise<void> {
    try {
      await this.deleteObjectUseCase.execute(
        new DeleteObjectCommand(minioPath),
      );
    } catch (err) {
      this.logger.warn(
        {
          fileName: minioPath,
          err: err as Error,
        },
        'Failed to clean up MinIO processing file',
      );
    }
  }

  private async tryMarkSourceFailed(
    source: FileSource,
    errorMessage: string,
    errorCode?: SourceProcessingErrorCode,
  ): Promise<void> {
    try {
      await this.markSourceFailedUseCase.execute(
        new MarkSourceFailedCommand({
          sourceId: source.id,
          errorMessage,
          errorCode,
        }),
      );
    } catch (err) {
      this.logger.error(
        {
          sourceId: source.id,
          err: err as Error,
        },
        'Failed to mark source as FAILED',
      );
    }
  }
}
