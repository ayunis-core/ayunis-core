import type { FileRetrieverResult } from 'src/domain/retrievers/file-retrievers/domain/file-retriever-result.entity';
import type { File } from 'src/domain/retrievers/file-retrievers/domain/file.entity';
import type { ProcessingContext } from 'src/common/types/processing-context';
import type { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import type { UsageBilling } from 'src/domain/usage/application/models/usage-billing';

export interface FileRetrieverProcessOptions {
  pageLimit?: number;
  context?: ProcessingContext;
  cacheIdentity?: string;
  /** Local PDF parsing: one result page per PDF page instead of one for the whole text. */
  splitPages?: boolean;
  /** Whom the OCR calls are billed to; unbilled without it. */
  billing?: UsageBilling;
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

/** One OCR provider call. */
export abstract class PdfOcrRequestPort {
  abstract processFile(
    file: File,
    options?: { pageLimit?: number },
  ): Promise<PdfOcrResponse>;
}
