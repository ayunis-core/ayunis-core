import { Injectable, Logger } from '@nestjs/common';
import { getAyunisInference } from 'src/common/clients/ayunis-inference/generated/ayunisInference';
import type { OcrResponse } from 'src/common/clients/ayunis-inference/generated/ayunisInference.schemas';
import { validationErrorTypesOf } from 'src/common/clients/ayunis-inference/validation-error-types';
import { extractUpstreamStatus } from 'src/common/errors/extract-upstream-status.helper';
import { wrapProviderFailure } from 'src/common/errors/wrap-provider-failure.helper';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import {
  EmptyOcrResultError,
  FileRetrieverUnexpectedError,
  UnprocessableDocumentError,
} from 'src/domain/retrievers/file-retrievers/application/file-retriever.errors';
import {
  PdfOcrRequestPort,
  type PdfOcrRequestOptions,
  type PdfOcrResponse,
} from 'src/domain/retrievers/file-retrievers/application/ports/file-retriever.handler.port';
import {
  FileRetrieverPage,
  FileRetrieverResult,
} from 'src/domain/retrievers/file-retrievers/domain/file-retriever-result.entity';
import type { File } from 'src/domain/retrievers/file-retrievers/domain/file.entity';
import { OcrPriority } from 'src/domain/retrievers/file-retrievers/domain/value-objects/ocr-priority.enum';

const MODEL_NAME = 'ayunis-ocr';

// The service gives an interactive request OCR_TIMEOUT_SECONDS (300 s) and a
// background one, which waits behind interactive pages, OCR_BACKGROUND_
// TIMEOUT_SECONDS (900 s), then answers 504; the headroom lets that
// classified answer arrive before our own deadline fires.
const TIMEOUT_MS: Record<OcrPriority, number> = {
  [OcrPriority.INTERACTIVE]: 310_000,
  [OcrPriority.BACKGROUND]: 910_000,
};

// The 422 error types that blame the PDF itself. Any other 422 type
// (`missing`, `extra_forbidden`, ...) means our request broke the contract.
const DOCUMENT_ERROR_TYPES = new Set([
  'pdf_unreadable',
  'pdf_password_protected',
  'base64_decode',
]);

/**
 * OCR through ayunis-inference's `POST /ocr`, one PDF batch per request. The
 * service retries failed pages itself and reads no text from inside
 * pictures.
 */
@Injectable()
export class AyunisOcrHandler extends PdfOcrRequestPort {
  private readonly logger = new Logger(AyunisOcrHandler.name);

  async processFile(
    file: File,
    {
      pageLimit,
      timeoutMs,
      priority = OcrPriority.INTERACTIVE,
    }: PdfOcrRequestOptions = {},
  ): Promise<PdfOcrResponse> {
    let response: OcrResponse;
    try {
      response = await getAyunisInference().ocr(
        {
          model: MODEL_NAME,
          document: file.fileData.toString('base64'),
          priority,
        },
        { timeout: deadlineOf(priority, timeoutMs) },
      );
    } catch (error) {
      // The client's slim error carries status and 422 types, never the PDF.
      this.logger.error(
        { err: error as Error, bytes: file.fileData.length },
        'Ayunis OCR request failed',
      );
      throw classifyFailure(error);
    }
    const answered =
      pageLimit === undefined
        ? response.pages
        : response.pages.slice(0, pageLimit);
    const pages = answered.map(
      (page) => new FileRetrieverPage(page.markdown, page.page),
    );
    if (pages.length === 0) {
      throw new EmptyOcrResultError({ model: MODEL_NAME, pageCount: 0 });
    }
    return {
      result: new FileRetrieverResult(pages, { model: MODEL_NAME }),
      usage: {
        provider: ModelProvider.AYUNIS,
        modelName: MODEL_NAME,
        pages: reportedPagesOf(response.usage),
      },
    };
  }
}

// A shorter deadline (the batching handler's for single pages, tuned for
// Mistral stalls) applies to interactive requests only: a background page
// waits behind interactive ones at the service and would be cut while it
// waits.
function deadlineOf(priority: OcrPriority, timeoutMs?: number): number {
  const deadline = TIMEOUT_MS[priority];
  if (priority === OcrPriority.BACKGROUND || timeoutMs === undefined)
    return deadline;
  return Math.min(timeoutMs, deadline);
}

// Read defensively: an answer without usage must count as unreported
// usage, which billing handles, not fail on a missing property.
function reportedPagesOf(usage: { pages?: number } | undefined): number | null {
  return usage?.pages ?? null;
}

/**
 * Transport failures and 5xx group under PROVIDER_UNAVAILABLE_*_AYUNIS; a
 * PDF the service cannot read is a document error, so the caller may parse
 * it locally. Everything else (401 token, 404 model, 413 above the service's
 * limits, a request-shape 422) is our configuration or contract bug.
 */
function classifyFailure(error: unknown): Error {
  const providerError = wrapProviderFailure(error, {
    provider: 'ayunis',
    modelId: MODEL_NAME,
  });
  if (providerError) return providerError;
  const types = validationErrorTypesOf(error);
  if (types.length > 0 && types.every((type) => DOCUMENT_ERROR_TYPES.has(type)))
    return new UnprocessableDocumentError(
      'The document could not be processed',
      { model: MODEL_NAME, validationErrorTypes: types },
    );
  return new FileRetrieverUnexpectedError(
    error instanceof Error ? error : new Error(String(error)),
    { model: MODEL_NAME, upstreamStatus: extractUpstreamStatus(error) },
  );
}
