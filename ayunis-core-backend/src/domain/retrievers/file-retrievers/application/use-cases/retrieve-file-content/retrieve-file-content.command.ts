import type { ProcessingContext } from 'src/common/types/processing-context';
import type { LocalFile } from 'src/domain/retrievers/file-retrievers/domain/file.entity';
import type { Billing } from 'src/iam/quotas/application/models/billing.model';
import { OcrPriority } from 'src/domain/retrievers/file-retrievers/domain/value-objects/ocr-priority.enum';

export class RetrieveFileContentCommand {
  public readonly fileData: Buffer;
  /** A PDF, office document or recording already on local disk; `fileData` is then empty. */
  public readonly localFile?: LocalFile;
  public readonly fileName: string;
  public readonly fileType: string;
  public readonly allowLocalPdfParsing: boolean;
  public readonly pdfPageLimit: number | undefined;
  public readonly processingContext?: ProcessingContext;
  public readonly cacheIdentity?: string;
  /** PDFs (also converted office files) are read from their text layer, OCR'd only without usable text. */
  public readonly pdfTextLayerFirst: boolean;
  /** Requested and paid for by the platform rather than an org, so no org context is required. */
  public readonly onBehalfOfPlatform: boolean;
  /** Whom the paid provider calls of a processed upload are billed to; unbilled without it. */
  public readonly billing?: Billing;
  /** Who waits for the OCR; interactive unless a background caller says so. */
  public readonly ocrPriority: OcrPriority;

  constructor(params: {
    fileData: Buffer;
    localFile?: LocalFile;
    fileName: string;
    fileType: string;
    allowLocalPdfParsing?: boolean;
    pdfPageLimit?: number;
    processingContext?: ProcessingContext;
    cacheIdentity?: string;
    pdfTextLayerFirst?: boolean;
    onBehalfOfPlatform?: boolean;
    billing?: Billing;
    ocrPriority?: OcrPriority;
  }) {
    this.fileData = params.fileData;
    this.localFile = params.localFile;
    this.fileName = params.fileName;
    this.fileType = params.fileType;
    this.allowLocalPdfParsing = params.allowLocalPdfParsing ?? true;
    this.pdfPageLimit = params.pdfPageLimit;
    this.processingContext = params.processingContext;
    this.cacheIdentity = params.cacheIdentity;
    this.pdfTextLayerFirst = params.pdfTextLayerFirst ?? false;
    this.onBehalfOfPlatform = params.onBehalfOfPlatform ?? false;
    this.billing = params.billing;
    this.ocrPriority = params.ocrPriority ?? OcrPriority.INTERACTIVE;
  }
}
