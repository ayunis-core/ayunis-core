import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { ExportDocumentCommand } from 'src/domain/documents/application/use-cases/export-document/export-document.command';
import { ExportDocumentUseCase } from 'src/domain/documents/application/use-cases/export-document/export-document.use-case';
import { recordingSummaryDocumentHtml } from 'src/domain/recordings/application/models/recording-summary-document.model';
import { RecordingRepository } from 'src/domain/recordings/application/ports/recording.repository.port';
import { RecordingSummaryRepository } from 'src/domain/recordings/application/ports/recording-summary.repository.port';
import {
  RecordingNotFoundError,
  RecordingSummaryNotFoundError,
  UnexpectedRecordingError,
} from 'src/domain/recordings/application/recordings.errors';
import { RecordingAccessService } from 'src/domain/recordings/application/services/recording-access.service';
import { RecordingSpeakersService } from 'src/domain/recordings/application/services/recording-speakers.service';
import { RecordingSummaryStatus } from 'src/domain/recordings/domain/recording-summary-status.enum';
import { ExportRecordingSummaryQuery } from './export-recording-summary.query';

export interface RecordingSummaryFile {
  buffer: Buffer;
  /** The recording's name, for the file name. */
  name: string;
  mimeType: string;
}

const MIME_TYPES = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pdf: 'application/pdf',
} as const;

/**
 * Generated minutes as a Word or PDF document in the organization's
 * document typography, for everyone who may read the recording.
 */
@Injectable()
export class ExportRecordingSummaryUseCase {
  private readonly logger = new Logger(ExportRecordingSummaryUseCase.name);

  constructor(
    private readonly recordings: RecordingRepository,
    private readonly summaries: RecordingSummaryRepository,
    private readonly access: RecordingAccessService,
    private readonly speakers: RecordingSpeakersService,
    private readonly exportDocument: ExportDocumentUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRecordingError)
  async execute(
    query: ExportRecordingSummaryQuery,
  ): Promise<RecordingSummaryFile> {
    const { recordingId, summaryId, format } = query;
    this.logger.log(
      { recordingId, summaryId, format },
      'Exporting recording summary',
    );
    const recording = await this.recordings.findById(recordingId);
    if (!recording) throw new RecordingNotFoundError(recordingId);
    await this.access.requireRead(recording);
    const summary = await this.summaries.findOfRecording(
      recordingId,
      summaryId,
    );
    if (summary?.status !== RecordingSummaryStatus.READY || !summary.content) {
      throw new RecordingSummaryNotFoundError(summaryId);
    }
    const buffer = await this.exportDocument.execute(
      new ExportDocumentCommand({
        html: recordingSummaryDocumentHtml(
          recording.name,
          summary.content,
          await this.speakers.namedSpeakersOf(recording.id),
        ),
        format,
      }),
    );
    return { buffer, name: recording.name, mimeType: MIME_TYPES[format] };
  }
}
