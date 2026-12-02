import { Injectable, Logger } from '@nestjs/common';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { ExportHtmlDocumentCommand } from 'src/domain/artifacts/application/use-cases/export-html-document/export-html-document.command';
import { ExportHtmlDocumentUseCase } from 'src/domain/artifacts/application/use-cases/export-html-document/export-html-document.use-case';
import { GetDocumentDefaultsUseCase } from 'src/domain/letterheads/application/use-cases/get-document-defaults/get-document-defaults.use-case';
import { recordingSummaryDocumentHtml } from 'src/domain/recordings/application/models/recording-summary-document';
import { RecordingRepository } from 'src/domain/recordings/application/ports/recording.repository';
import { RecordingSummaryRepository } from 'src/domain/recordings/application/ports/recording-summary.repository';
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
 * A generated summary as a Word or PDF document in the organization's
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
    private readonly documentDefaults: GetDocumentDefaultsUseCase,
    private readonly exportHtmlDocument: ExportHtmlDocumentUseCase,
  ) {}

  @HandleUnexpectedErrors(UnexpectedRecordingError)
  async execute(
    query: ExportRecordingSummaryQuery,
  ): Promise<RecordingSummaryFile> {
    const { recordingId, format } = query;
    this.logger.log({ recordingId, format }, 'Exporting recording summary');
    const recording = await this.recordings.findById(recordingId);
    if (!recording) throw new RecordingNotFoundError(recordingId);
    await this.access.requireRead(recording);
    const summary = await this.summaries.findByRecordingId(recordingId);
    if (summary?.status !== RecordingSummaryStatus.READY || !summary.content) {
      throw new RecordingSummaryNotFoundError(recordingId);
    }
    const buffer = await this.exportHtmlDocument.execute(
      new ExportHtmlDocumentCommand(
        recordingSummaryDocumentHtml(
          recording.name,
          summary.content,
          await this.speakers.namedSpeakersOf(recording.id),
        ),
        format,
        await this.documentDefaults.execute(),
      ),
    );
    return { buffer, name: recording.name, mimeType: MIME_TYPES[format] };
  }
}
