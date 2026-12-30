import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import sourceUploadConfig from 'src/config/source-upload.config';
import transcriptionConfig from 'src/config/transcription.config';
import { ContextService } from 'src/common/context/services/context.service';
import { getRequiredUserContext } from 'src/common/context/required-context';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import {
  detectFileType,
  getCanonicalMimeType,
  SUPPORTED_AUDIO_FILE_TYPES,
  SUPPORTED_FILE_TYPES,
} from 'src/common/util/file-type';
import {
  maxSourceFileBytes,
  sourceFileRejection,
} from 'src/domain/sources/domain/source-file-acceptance';
import { SourceFileRejection } from 'src/domain/sources/domain/source-file-rejection.enum';
import { EmbeddingReadinessService } from 'src/domain/sources/application/services/embedding-readiness.service';
import { SourceUploadSessionRepository } from 'src/domain/sources/application/ports/source-upload-session.repository.port';
import {
  EmptyFileDataError,
  FileTooLargeError,
  UnexpectedSourceError,
  UnsupportedFileTypeError,
  UnsupportedSourceFileTypeError,
} from 'src/domain/sources/application/sources.errors';
import { recordSourceUploadOutcome } from 'src/domain/sources/application/util/source-upload-telemetry.util';
import { SourceUploadSession } from 'src/domain/sources/domain/upload/source-upload-session.entity';
import { SourceUploadPipeline } from 'src/domain/sources/domain/upload/source-upload-pipeline.enum';
import { SourceUploadTargetType } from 'src/domain/sources/domain/upload/source-upload-target-type.enum';
import { SOURCE_UPLOAD_PART_SIZE_BYTES } from 'src/domain/sources/domain/upload/source-upload.constants';
import { AssertOrgActiveUseCase } from 'src/iam/orgs/application/use-cases/assert-org-active/assert-org-active.use-case';
import { EnsureCreditsAvailableQuery } from 'src/iam/quotas/application/use-cases/ensure-credits-available/ensure-credits-available.query';
import { EnsureCreditsAvailableUseCase } from 'src/iam/quotas/application/use-cases/ensure-credits-available/ensure-credits-available.use-case';
import { CreateSourceUploadSessionCommand } from './create-source-upload-session.command';

export interface CreatedSourceUpload {
  session: SourceUploadSession;
  partSizeBytes: number;
}

/**
 * Reserves a server-chosen storage key for one file after the cheap checks
 * (type, size, organisation state, embedding model, credits) so a doomed
 * upload is rejected before any bytes move. The caller has already authorised
 * the target and checked its source capacity; a usage limit goes in `admit`.
 */
@Injectable()
export class CreateSourceUploadSessionUseCase {
  private readonly logger = new Logger(CreateSourceUploadSessionUseCase.name);

  constructor(
    private readonly sessions: SourceUploadSessionRepository,
    private readonly assertOrgActive: AssertOrgActiveUseCase,
    private readonly embeddingReadiness: EmbeddingReadinessService,
    private readonly ensureCreditsAvailable: EnsureCreditsAvailableUseCase,
    private readonly contextService: ContextService,
    @Inject(transcriptionConfig.KEY)
    private readonly transcription: ConfigType<typeof transcriptionConfig>,
    @Inject(sourceUploadConfig.KEY)
    private readonly sourceUpload: ConfigType<typeof sourceUploadConfig>,
  ) {}

  @HandleUnexpectedErrors(UnexpectedSourceError)
  async execute(
    command: CreateSourceUploadSessionCommand,
  ): Promise<CreatedSourceUpload> {
    const { orgId, userId } = getRequiredUserContext(this.contextService);
    const fileType = this.assertAcceptable(command);
    await this.assertOrgActive.execute({ orgId });

    const session = SourceUploadSession.create(
      {
        orgId,
        userId,
        targetType: command.targetType,
        targetId: command.targetId,
        fileName: command.fileName,
        fileType,
        fileSize: command.fileSize,
      },
      new Date(),
    );

    if (session.pipeline === SourceUploadPipeline.DOCUMENT) {
      await this.embeddingReadiness.assertOrgCanEmbed(orgId);
    }

    // Before `admit`, so a refused recording is not charged to fair use.
    await this.ensureCreditsAvailable.execute(
      new EnsureCreditsAvailableQuery({ orgId, userId }),
    );
    await command.admit?.();
    await this.sessions.save(session);
    recordSourceUploadOutcome('created', session);

    this.logger.log(
      {
        uploadId: session.id,
        fileName: session.fileName,
        fileSize: session.fileSize,
        multipart: session.multipart,
      },
      'Created source upload session',
    );
    return { session, partSizeBytes: SOURCE_UPLOAD_PART_SIZE_BYTES };
  }

  /** Returns the canonical MIME type of an acceptable file. */
  private assertAcceptable(command: CreateSourceUploadSessionCommand): string {
    const { fileName, fileSize, targetType } = command;
    const type = detectFileType(command.mimeType, fileName);
    const limits = {
      documentMaxBytes: command.maxFileSizeBytes,
      pdfMaxBytes: this.sourceUpload.pdfMaxBytes,
      audioMaxBytes: this.transcription.maxUploadBytes,
    };
    const rejection = sourceFileRejection(
      { type, size: fileSize },
      targetType,
      limits,
    );
    if (rejection === SourceFileRejection.UNSUPPORTED_TYPE) {
      throw new UnsupportedFileTypeError(
        type === 'unknown' ? fileName : type,
        targetType === SourceUploadTargetType.RECORDING
          ? SUPPORTED_AUDIO_FILE_TYPES
          : SUPPORTED_FILE_TYPES,
      );
    }
    const canonical = getCanonicalMimeType(type);
    if (!canonical) throw new UnsupportedSourceFileTypeError(type);
    if (!Number.isInteger(fileSize) || fileSize <= 0) {
      throw new EmptyFileDataError(fileName);
    }
    if (rejection === SourceFileRejection.TOO_LARGE) {
      throw new FileTooLargeError(maxSourceFileBytes(type, limits));
    }
    return canonical;
  }
}
