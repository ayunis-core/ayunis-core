import { Inject, Injectable } from '@nestjs/common';
import { ConfigType } from '@nestjs/config';
import type { Job } from 'bullmq';
import { tmpdir } from 'os';
import { join } from 'path';
import type { ProcessingContext } from 'src/common/types/processing-context';
import {
  detectFileType,
  isAudioFile,
  isCSVFile,
  isOfficeDocumentFile,
  isSpreadsheetFile,
  type DetectedFileType,
} from 'src/common/util/file-type';
import transcriptionConfig from 'src/config/transcription.config';
import type { LocalFile } from 'src/domain/retrievers/file-retrievers/domain/file.entity';
import { PreflightCheckCommand } from 'src/domain/retrievers/file-retrievers/application/use-cases/preflight-check/preflight-check.command';
import { PreflightCheckUseCase } from 'src/domain/retrievers/file-retrievers/application/use-cases/preflight-check/preflight-check.use-case';
import { RetrieveFileContentCommand } from 'src/domain/retrievers/file-retrievers/application/use-cases/retrieve-file-content/retrieve-file-content.command';
import { RetrieveFileContentUseCase } from 'src/domain/retrievers/file-retrievers/application/use-cases/retrieve-file-content/retrieve-file-content.use-case';
import type { DocumentToProcess } from 'src/domain/sources/application/models/document-to-process.model';
import { SpreadsheetParserPort } from 'src/domain/sources/application/ports/spreadsheet-parser.port';
import { StoredSourceFileService } from 'src/domain/sources/application/services/stored-source-file.service';
import { EmptyFileDataError } from 'src/domain/sources/application/sources.errors';
import { tableToText } from 'src/domain/sources/application/util/table-to-text.util';
import type { Billing } from 'src/iam/quotas/application/models/billing.model';
import type { OcrPriority } from 'src/domain/retrievers/file-retrievers/domain/value-objects/ocr-priority.enum';
import { processingStage } from 'src/common/queue/job-telemetry';
import {
  audioStagingRoot,
  withStagedJobFile,
} from 'src/domain/sources/application/util/staged-job-file.util';

function isProcessedFromDisk(fileType: DetectedFileType): boolean {
  return fileType === 'pdf' || isOfficeDocumentFile(fileType);
}

/**
 * The text of a document job's file: read, converted, OCRed or transcribed.
 * With `billing`, its OCR and transcription calls are billed.
 */
@Injectable()
export class DocumentTextExtractor {
  constructor(
    private readonly retrieveFileContentUseCase: RetrieveFileContentUseCase,
    private readonly preflightCheckUseCase: PreflightCheckUseCase,
    private readonly storedFiles: StoredSourceFileService,
    private readonly spreadsheetParser: SpreadsheetParserPort,
    @Inject(transcriptionConfig.KEY)
    private readonly transcription: ConfigType<typeof transcriptionConfig>,
  ) {}

  extract(
    job: Job,
    document: DocumentToProcess,
    context: ProcessingContext,
    billing: Billing | undefined,
  ): Promise<string> {
    const { fileName, fileType } = document;
    return isAudioFile(detectFileType(fileType, fileName))
      ? this.transcribeRecording(job, document, context, billing)
      : this.extractDocument(job, document, context, billing);
  }

  private async extractDocument(
    job: Job,
    document: DocumentToProcess,
    context: ProcessingContext,
    billing: Billing | undefined,
  ): Promise<string> {
    const { fileName, fileType } = document;
    if (!isProcessedFromDisk(detectFileType(fileType, fileName))) {
      return this.extractBuffered(job, document, context, billing);
    }
    return this.withStagedFile(
      job,
      document,
      join(tmpdir(), 'ayunis-documents'),
      async (localFile) => {
        // Direct uploads reach the API only as a storage reference, so the
        // page cap is enforced here, before OCR.
        await this.preflightCheckUseCase.execute(
          new PreflightCheckCommand({
            fileData: Buffer.alloc(0),
            localFile,
            fileName,
            fileType,
          }),
        );
        return this.retrieveText(document, localFile, context, billing);
      },
    );
  }

  private async extractBuffered(
    job: Job,
    document: DocumentToProcess,
    context: ProcessingContext,
    billing: Billing | undefined,
  ): Promise<string> {
    const {
      minioPath,
      fileName,
      fileType,
      expectedSize,
      expectedETag,
      priority,
    } = document;
    const fileBuffer = await processingStage('document.download', () =>
      document.retainFile
        ? this.storedFiles.readRetained(minioPath, expectedSize, expectedETag)
        : this.storedFiles.read(minioPath, expectedSize, expectedETag),
    );
    await job.updateProgress({ stage: 'extracting' });
    return processingStage('document.extraction', () =>
      this.extractText(
        { fileBuffer, fileName, fileType, priority },
        context,
        billing,
      ),
    );
  }

  private transcribeRecording(
    job: Job,
    document: DocumentToProcess,
    context: ProcessingContext,
    billing: Billing | undefined,
  ): Promise<string> {
    const root = audioStagingRoot(this.transcription);
    return this.withStagedFile(job, document, root, (localFile) =>
      this.retrieveText(document, localFile, context, billing),
    );
  }

  private withStagedFile<T>(
    job: Job,
    document: DocumentToProcess,
    root: string,
    use: (localFile: LocalFile) => Promise<T>,
  ): Promise<T> {
    return withStagedJobFile(this.storedFiles, document, root, use, () =>
      job.updateProgress({ stage: 'extracting' }),
    );
  }

  private async retrieveText(
    document: DocumentToProcess,
    localFile: LocalFile,
    processingContext: ProcessingContext,
    billing: Billing | undefined,
  ): Promise<string> {
    const result = await this.retrieveFileContentUseCase.execute(
      new RetrieveFileContentCommand({
        fileData: Buffer.alloc(0),
        localFile,
        fileName: document.fileName,
        fileType: document.fileType,
        processingContext,
        billing,
        ocrPriority: document.priority,
      }),
    );
    return result.pages.map((page) => page.text).join('\n');
  }

  private async extractText(
    file: {
      fileBuffer: Buffer;
      fileName: string;
      fileType: string;
      priority?: OcrPriority;
    },
    processingContext: ProcessingContext,
    billing: Billing | undefined,
  ): Promise<string> {
    const { fileBuffer, fileName, fileType, priority } = file;
    const detected = detectFileType(fileType, fileName);
    if (isCSVFile(detected)) {
      const csv = await this.spreadsheetParser.parseCsv(
        fileBuffer.toString('utf8').replace(/^\uFEFF/, ''),
      );
      return this.requireRows(
        tableToText([{ sheetName: '', ...csv }], false),
        fileName,
      );
    }
    if (isSpreadsheetFile(detected)) {
      const sheets = await this.spreadsheetParser.parseWorkbook(fileBuffer);
      return this.requireRows(tableToText(sheets, sheets.length > 1), fileName);
    }
    const result = await this.retrieveFileContentUseCase.execute(
      new RetrieveFileContentCommand({
        fileData: fileBuffer,
        fileName,
        fileType,
        processingContext,
        billing,
        ocrPriority: priority,
      }),
    );
    return result.pages.map((page) => page.text).join('\n');
  }

  private requireRows(text: string, fileName: string): string {
    if (text === '') throw new EmptyFileDataError(fileName);
    return text;
  }
}
