import { createHash } from 'crypto';
import {
  ProcessingStoppedError,
  type ProcessingContext,
} from 'src/common/types/processing-context';
import { Injectable, Logger } from '@nestjs/common';
import {
  FileRetrieverPage,
  FileRetrieverResult,
} from 'src/domain/retrievers/file-retrievers/domain/file-retriever-result.entity';
import { RetrieveFileContentCommand } from './retrieve-file-content.command';
import { FileRetrieverRegistry } from 'src/domain/retrievers/file-retrievers/application/file-retriever-handler.registry';
import {
  File,
  type LocalFile,
} from 'src/domain/retrievers/file-retrievers/domain/file.entity';
import { FileRetrieverType } from 'src/domain/retrievers/file-retrievers/domain/value-objects/file-retriever-type.enum';
import {
  EmptyOcrResultError,
  UnprocessableDocumentError,
  FileRetrieverProviderNotAvailableError,
  FileRetrieverUnauthorizedError,
  FileRetrieverUnexpectedError,
  InvalidFileTypeError,
  TooManyPagesError,
} from 'src/domain/retrievers/file-retrievers/application/file-retriever.errors';
import {
  DetectedFileType,
  detectFileType,
  getCanonicalMimeType,
  isAudioFile,
  isHtmlFile,
  isOfficeDocumentFile,
  MIME_TYPES,
} from 'src/common/util/file-type';
import {
  decodeHtmlDocument,
  extractHtmlDocumentText,
} from 'src/common/util/html-text-extraction';
import * as cheerio from 'cheerio';
import { EmlAttachment, parseEml } from 'src/common/util/eml';
import { ContextService } from 'src/common/context/services/context.service';
import { HandleUnexpectedErrors } from 'src/common/decorators/handle-unexpected-errors.decorator';
import { DocumentConverterPort } from 'src/domain/retrievers/file-retrievers/application/ports/document-converter.port';
import { MsgParserPort } from 'src/domain/retrievers/file-retrievers/application/ports/msg-parser.port';
import { TranscribeRecordingUseCase } from 'src/domain/transcriptions/application/use-cases/transcribe-recording/transcribe-recording.use-case';
import { TranscribeCommand } from 'src/domain/transcriptions/application/use-cases/transcribe/transcribe.command';
import { PreflightCheckUseCase } from 'src/domain/retrievers/file-retrievers/application/use-cases/preflight-check/preflight-check.use-case';
import { PreflightCheckCommand } from 'src/domain/retrievers/file-retrievers/application/use-cases/preflight-check/preflight-check.command';
import { readTextLayerFirst, type PdfProcessOptions } from './text-layer';
import type { FileRetrieverProcessOptions } from 'src/domain/retrievers/file-retrievers/application/ports/file-retriever.handler';
import {
  OcrModelResolver,
  type OcrEngine,
} from 'src/domain/retrievers/file-retrievers/application/services/ocr-model-resolver.service';
import {
  attachmentSection,
  attachmentSkipNote,
  isExtractableAttachment,
} from './eml-attachments';

// Only these are processed from disk; everything else is small and read whole.
function readsFromDisk(fileType: DetectedFileType): boolean {
  return (
    fileType === 'pdf' ||
    isOfficeDocumentFile(fileType) ||
    isAudioFile(fileType)
  );
}

function pdfNameOf(fileName: string): string {
  return fileName.replace(/\.\w+$/, '.pdf');
}

// Attached emails are extracted, but their own attachments stay listed by name.
const MAX_EML_ATTACHMENT_DEPTH = 1;

// One retrieval, its email attachments included.
interface RetrievalScope {
  readonly emlDepth: number;
  /** Looked up once, on the first document that needs OCR. */
  readonly ocr: () => Promise<OcrEngine | null>;
}

function once<T>(load: () => Promise<T>): () => Promise<T> {
  let loaded: Promise<T> | undefined;
  return () => (loaded ??= load());
}

@Injectable()
export class RetrieveFileContentUseCase {
  private readonly logger = new Logger(RetrieveFileContentUseCase.name);

  constructor(
    private readonly fileRetrieverRegistry: FileRetrieverRegistry,
    private readonly contextService: ContextService,
    private readonly documentConverter: DocumentConverterPort,
    private readonly msgParser: MsgParserPort,
    private readonly transcribeUseCase: TranscribeRecordingUseCase,
    private readonly preflightCheckUseCase: PreflightCheckUseCase,
    private readonly ocrModelResolver: OcrModelResolver,
  ) {}

  @HandleUnexpectedErrors(FileRetrieverUnexpectedError)
  async execute(
    command: RetrieveFileContentCommand,
  ): Promise<FileRetrieverResult> {
    this.logger.debug(
      { fileName: command.fileName },
      'Retrieving file content',
    );
    const orgId = this.contextService.get('orgId');
    if (!orgId && !command.onBehalfOfPlatform) {
      throw new FileRetrieverUnauthorizedError();
    }
    return this.retrieve(command, {
      emlDepth: 0,
      ocr: once(() =>
        this.ocrModelResolver.resolve(!command.onBehalfOfPlatform),
      ),
    });
  }

  private async retrieve(
    command: RetrieveFileContentCommand,
    scope: RetrievalScope,
  ): Promise<FileRetrieverResult> {
    const fileType = detectFileType(command.fileType, command.fileName);
    if (command.localFile && !readsFromDisk(fileType)) {
      throw new Error(`A ${fileType} file cannot be read from disk`);
    }

    if (fileType === 'txt') return this.processText(command.fileData);
    if (isHtmlFile(fileType)) return this.processHtml(command.fileData);

    if (fileType === 'eml') {
      return this.processEml(command, scope);
    }

    if (fileType === 'msg') {
      const text = await this.msgParser.extractText(command.fileData);
      return new FileRetrieverResult([new FileRetrieverPage(text, 1)]);
    }

    if (fileType === 'pdf') {
      return await this.processPdf(
        new File(
          command.fileData,
          command.fileName,
          command.fileType,
          command.localFile,
        ),
        scope.ocr,
        {
          allowLocalParsing: command.allowLocalPdfParsing,
          textLayerFirst: command.pdfTextLayerFirst,
          pageLimit: command.pdfPageLimit,
          context: command.processingContext,
          cacheIdentity: command.cacheIdentity,
        },
      );
    }

    if (isOfficeDocumentFile(fileType)) {
      return await this.processOfficeDocument(command, scope.ocr);
    }

    if (isAudioFile(fileType)) {
      return await this.processAudio(
        command.fileData,
        command.localFile,
        command.fileName,
        command.fileType,
        command.processingContext,
      );
    }

    throw new InvalidFileTypeError(fileType);
  }

  private processText(fileData: Buffer): FileRetrieverResult {
    const text = fileData.toString('utf8').replace(/^\uFEFF/, '');
    return new FileRetrieverResult([new FileRetrieverPage(text, 1)]);
  }

  private processHtml(fileData: Buffer): FileRetrieverResult {
    try {
      const html = decodeHtmlDocument(fileData);
      const text = extractHtmlDocumentText(cheerio.load(html));
      if (text === '') throw new EmptyOcrResultError();
      return new FileRetrieverResult([new FileRetrieverPage(text, 1)]);
    } catch (error) {
      if (error instanceof UnprocessableDocumentError) throw error;
      throw new UnprocessableDocumentError(
        'The HTML document could not be read',
        {
          error: error instanceof Error ? error : undefined,
        },
      );
    }
  }

  private async processEml(
    command: RetrieveFileContentCommand,
    scope: RetrievalScope,
  ): Promise<FileRetrieverResult> {
    const { text, attachments } = await parseEml(command.fileData);
    const sections = [text];
    if (scope.emlDepth < MAX_EML_ATTACHMENT_DEPTH) {
      sections.push(
        ...(await this.extractAttachments(attachments, command, scope)),
      );
    }
    return new FileRetrieverResult([
      new FileRetrieverPage(sections.join('\n\n'), 1),
    ]);
  }

  private async extractAttachments(
    attachments: EmlAttachment[],
    command: RetrieveFileContentCommand,
    scope: RetrievalScope,
  ): Promise<string[]> {
    const sections: string[] = [];
    const startedAt = Date.now();
    // Sequential so one email cannot fan out a burst of OCR requests.
    for (const attachment of attachments) {
      const fileType = detectFileType(
        attachment.contentType,
        attachment.filename,
      );
      if (!isExtractableAttachment(fileType)) continue;
      const skipNote = attachmentSkipNote(sections.length, startedAt);
      sections.push(
        skipNote
          ? attachmentSection(attachment.filename, skipNote)
          : await this.extractAttachment(attachment, fileType, command, scope),
      );
    }
    return sections;
  }

  private async extractAttachment(
    attachment: EmlAttachment,
    fileType: DetectedFileType,
    command: RetrieveFileContentCommand,
    scope: RetrievalScope,
  ): Promise<string> {
    // Like direct uploads, trust the detected type over the part's label.
    const mimeType = getCanonicalMimeType(fileType) ?? attachment.contentType;
    try {
      if (fileType === 'pdf') {
        await this.preflightCheckUseCase.execute(
          new PreflightCheckCommand({
            fileData: attachment.content,
            fileName: attachment.filename,
            fileType: mimeType,
          }),
        );
      }
      const result = await this.retrieve(
        new RetrieveFileContentCommand({
          fileData: attachment.content,
          fileName: attachment.filename,
          fileType: mimeType,
          allowLocalPdfParsing: command.allowLocalPdfParsing,
          pdfPageLimit: command.pdfPageLimit,
          processingContext: command.processingContext,
        }),
        { ...scope, emlDepth: scope.emlDepth + 1 },
      );
      return attachmentSection(
        attachment.filename,
        result.pages.map((page) => page.text).join('\n'),
      );
    } catch (error) {
      // A stopped source is not a bad attachment: the remaining ones must not
      // be converted either, and the consumer handles the stop.
      if (error instanceof ProcessingStoppedError) throw error;
      this.logger.warn(
        { fileName: attachment.filename, err: error as Error },
        'Could not extract email attachment',
      );
      // Only the page-limit message is shown; other errors may carry
      // provider internals that do not belong in the source text.
      const note =
        error instanceof TooManyPagesError
          ? `[Content could not be extracted: ${error.message}]`
          : '[Content could not be extracted.]';
      return attachmentSection(attachment.filename, note);
    }
  }

  /**
   * PDF: Prefer Mistral OCR, fallback to pdf-parse. With `textLayerFirst`,
   * a usable text layer is taken without OCR.
   */
  private async processPdf(
    file: File,
    ocr: RetrievalScope['ocr'],
    options: PdfProcessOptions = {},
  ): Promise<FileRetrieverResult> {
    const engine = await ocr();
    const { textLayerFirst, ...ocrFirst } = options;
    if (textLayerFirst)
      return readTextLayerFirst(
        this.fileRetrieverRegistry,
        file,
        engine !== null,
        // The layer was read already; reading it again would lose its pages.
        () =>
          this.processPdf(file, ocr, { ...ocrFirst, allowLocalParsing: false }),
      );
    const { allowLocalParsing = true, ...ocrOptions } = ocrFirst;
    if (!engine) {
      if (!allowLocalParsing) {
        throw new FileRetrieverProviderNotAvailableError('Mistral OCR');
      }
      return this.fileRetrieverRegistry
        .getHandler(FileRetrieverType.NPM_PDF_PARSE)
        .processFile(file);
    }

    try {
      return await this.processWithOcr(file, engine, ocrOptions);
    } catch (error) {
      if (!(error instanceof UnprocessableDocumentError)) throw error;
      if (!allowLocalParsing) throw error;
      return this.processLocalPdfFallback(file, error);
    }
  }

  private processWithOcr(
    file: File,
    engine: OcrEngine,
    { pageLimit, context, cacheIdentity }: FileRetrieverProcessOptions,
  ): Promise<FileRetrieverResult> {
    const handler = this.fileRetrieverRegistry.getHandler(engine.handler);
    const { model } = engine;
    if (pageLimit === undefined && !context && !cacheIdentity && !model)
      return handler.processFile(file);
    return handler.processFile(file, {
      pageLimit,
      context,
      cacheIdentity,
      model,
    });
  }

  private async processLocalPdfFallback(
    file: File,
    ocrError: UnprocessableDocumentError,
  ): Promise<FileRetrieverResult> {
    this.logger.warn(
      { fileName: file.filename },
      'OCR could not read the document; trying local PDF parsing',
    );
    try {
      const result = await this.fileRetrieverRegistry
        .getHandler(FileRetrieverType.NPM_PDF_PARSE)
        .processFile(file);
      if (result.pages.some((page) => page.text.trim().length > 0)) {
        return result;
      }
    } catch (error) {
      this.logger.warn(
        { fileName: file.filename, err: error as Error },
        'Local PDF fallback failed',
      );
    }
    throw ocrError;
  }

  /**
   * DOCX/PPTX/ODT/ODP: Convert to PDF via Gotenberg, then process as PDF.
   */
  private async processOfficeDocument(
    command: RetrieveFileContentCommand,
    ocr: RetrievalScope['ocr'],
  ): Promise<FileRetrieverResult> {
    const { fileData, fileName, processingContext: context } = command;
    const textLayerFirst = command.pdfTextLayerFirst;
    if (command.localFile) {
      return this.processOfficeFile(command.localFile, fileName, ocr, {
        context,
        textLayerFirst,
      });
    }
    const pdfBuffer = await this.documentConverter.convertToPdf(
      fileData,
      fileName,
    );
    await this.preflightCheckUseCase.execute(
      new PreflightCheckCommand({
        fileData: pdfBuffer,
        fileName,
        fileType: MIME_TYPES.PDF,
      }),
    );
    return this.processPdf(
      new File(pdfBuffer, pdfNameOf(fileName), MIME_TYPES.PDF),
      ocr,
      {
        context,
        textLayerFirst,
        cacheIdentity: context
          ? createHash('sha256').update(fileData).digest('hex')
          : undefined,
      },
    );
  }

  // The converted PDF is written next to the original, in the directory the
  // caller staged it in and removes afterwards. Its checkpoints are keyed by
  // the original's hash, as on the in-memory path.
  private async processOfficeFile(
    original: LocalFile,
    fileName: string,
    ocr: RetrievalScope['ocr'],
    { context, textLayerFirst }: PdfProcessOptions,
  ): Promise<FileRetrieverResult> {
    const path = `${original.path}.pdf`;
    const { size } = await this.documentConverter.convertFileToPdf(
      original.path,
      fileName,
      path,
    );
    const pdf: LocalFile = { path, size, sha256: original.sha256 };
    await this.preflightCheckUseCase.execute(
      new PreflightCheckCommand({
        fileData: Buffer.alloc(0),
        localFile: pdf,
        fileName,
        fileType: MIME_TYPES.PDF,
      }),
    );
    return this.processPdf(
      new File(Buffer.alloc(0), pdfNameOf(fileName), MIME_TYPES.PDF, pdf),
      ocr,
      {
        context,
        textLayerFirst,
        cacheIdentity: context ? original.sha256 : undefined,
      },
    );
  }

  /**
   * Audio: Transcribe via STT and wrap the transcript as a single page.
   * The downstream chunking pipeline flattens pages with join('\n'), so a
   * single-page result is shape-equivalent to a TXT extraction.
   */
  private async processAudio(
    fileData: Buffer,
    recording: LocalFile | undefined,
    fileName: string,
    mimeType: string,
    processingContext?: ProcessingContext,
  ): Promise<FileRetrieverResult> {
    const { text } = await this.transcribeUseCase.execute(
      new TranscribeCommand({
        file: fileData,
        recording,
        fileName,
        mimeType,
        processingContext,
      }),
    );
    return new FileRetrieverResult([new FileRetrieverPage(text, 1)]);
  }
}
