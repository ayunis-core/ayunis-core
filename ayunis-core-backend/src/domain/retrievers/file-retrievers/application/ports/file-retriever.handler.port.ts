import type { FileRetrieverResult } from 'src/domain/retrievers/file-retrievers/domain/file-retriever-result.entity';
import type { File } from 'src/domain/retrievers/file-retrievers/domain/file.entity';
import type { ProcessingContext } from 'src/common/types/processing-context';
import type { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import type { Billing } from 'src/iam/quotas/application/models/billing.model';
import type { OcrPriority } from 'src/domain/retrievers/file-retrievers/domain/value-objects/ocr-priority.enum';

export interface FileRetrieverProcessOptions {
  pageLimit?: number;
  context?: ProcessingContext;
  cacheIdentity?: string;
  /** Deadline of one provider request, when shorter than the handler's own. */
  timeoutMs?: number;
  /** Local PDF parsing: one result page per PDF page instead of one for the whole text. */
  splitPages?: boolean;
  /** Whom the OCR calls are billed to; unbilled without it. */
  billing?: Billing;
  /** OCR: interactive when absent. */
  priority?: OcrPriority;
}

export abstract class FileRetrieverHandler {
  abstract processFile(
    file: File,
    options?: FileRetrieverProcessOptions,
  ): Promise<FileRetrieverResult>;
}

export interface OcrUsage {
  provider: ModelProvider;
  modelName: string;
  /** The pages the provider billed; `null` when it reported none. */
  pages: number | null;
}

export interface PdfOcrResponse {
  result: FileRetrieverResult;
  usage: OcrUsage;
}

export type PdfOcrRequestOptions = Pick<
  FileRetrieverProcessOptions,
  'pageLimit' | 'timeoutMs' | 'priority'
>;

/** One OCR provider call. */
export abstract class PdfOcrRequestPort {
  abstract processFile(
    file: File,
    options?: PdfOcrRequestOptions,
  ): Promise<PdfOcrResponse>;
}
