import { Inject, Injectable } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import sourceUploadConfig from 'src/config/source-upload.config';
import transcriptionConfig from 'src/config/transcription.config';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { detectFileType } from 'src/common/util/file-type';
import { UnexpectedSourceError } from 'src/domain/sources/application/sources.errors';
import { SourceFileRejection } from 'src/domain/sources/domain/source-file-rejection.enum';
import { sourceFileRejection } from 'src/domain/sources/domain/source-file-acceptance';
import { SourceUploadTargetType } from 'src/domain/sources/domain/upload/source-upload-target-type.enum';
import { CheckSourceFileAcceptanceQuery } from './check-source-file-acceptance.query';

/**
 * Whether a file that never passes the upload checks, such as a synced one,
 * would pass them: the same types and the same size limits. `null` when it
 * would.
 */
@Injectable()
export class CheckSourceFileAcceptanceUseCase {
  constructor(
    @Inject(transcriptionConfig.KEY)
    private readonly transcription: ConfigType<typeof transcriptionConfig>,
    @Inject(sourceUploadConfig.KEY)
    private readonly sourceUpload: ConfigType<typeof sourceUploadConfig>,
  ) {}

  @HandleUnexpectedErrors(UnexpectedSourceError)
  execute(
    query: CheckSourceFileAcceptanceQuery,
  ): Promise<SourceFileRejection | null> {
    return Promise.resolve(
      sourceFileRejection(
        { type: detectFileType('', query.fileName), size: query.size },
        SourceUploadTargetType.KNOWLEDGE_BASE,
        {
          documentMaxBytes: query.maxFileSizeBytes,
          pdfMaxBytes: this.sourceUpload.pdfMaxBytes,
          audioMaxBytes: this.transcription.maxUploadBytes,
        },
      ),
    );
  }
}
