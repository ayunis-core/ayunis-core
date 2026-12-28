import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';
import PQueue from 'p-queue';
import { assertProcessingActive } from 'src/common/types/processing-context';
import type { ProcessingContext } from 'src/common/types/processing-context';
import { ProviderTimeoutError } from 'src/common/errors/provider.errors';
import { UnprocessableDocumentError } from 'src/domain/retrievers/file-retrievers/application/file-retriever.errors';
import {
  FileRetrieverHandler,
  PdfOcrRequestPort,
  type FileRetrieverProcessOptions,
} from 'src/domain/retrievers/file-retrievers/application/ports/file-retriever.handler.port';
import {
  PdfBatcherPort,
  type PdfBatch,
} from 'src/domain/retrievers/file-retrievers/application/ports/pdf-batcher.port';
import { File } from 'src/domain/retrievers/file-retrievers/domain/file.entity';
import {
  FileRetrieverPage,
  FileRetrieverResult,
} from 'src/domain/retrievers/file-retrievers/domain/file-retriever-result.entity';
import { OcrPriority } from 'src/domain/retrievers/file-retrievers/domain/value-objects/ocr-priority.enum';
import type { OcrProvider } from 'src/config/retrieval.config';
import { BilledOcrCaller } from './billed-ocr-caller.service';

// p-queue starts the waiting task with the highest number first, in the
// order they were added within one number.
const QUEUE_PRIORITY: Record<OcrPriority, number> = {
  [OcrPriority.INTERACTIVE]: 1,
  [OcrPriority.BACKGROUND]: 0,
};

@Injectable()
export class BatchedPdfOcrHandler extends FileRetrieverHandler {
  private readonly logger = new Logger(BatchedPdfOcrHandler.name);
  private readonly maxPages: number;
  private readonly maxBytes: number;
  private readonly concurrency: number;
  private readonly pageTimeoutMs: number;
  private readonly slots: PQueue;
  private readonly backgroundShare: PQueue;

  constructor(
    private readonly batcher: PdfBatcherPort,
    private readonly ocr: PdfOcrRequestPort,
    private readonly billedOcr: BilledOcrCaller,
    config: ConfigService,
  ) {
    super();
    this.maxPages = positive(config.get('retrieval.ocrBatchPages', 20));
    this.maxBytes = positive(
      config.get('retrieval.ocrBatchBytes', 10 * 1024 * 1024),
    );
    this.concurrency = positive(config.get('retrieval.ocrConcurrency', 4));
    this.pageTimeoutMs =
      PAGE_TIMEOUT_MS[
        config.get<OcrProvider>('retrieval.ocrProvider', 'mistral')
      ];
    this.slots = new PQueue({ concurrency: this.concurrency });
    // Background work holds at most all slots but one, so a chat upload
    // finds one free even behind a bulk load. With a single slot there is
    // nothing to keep free.
    this.backgroundShare = new PQueue({
      concurrency: Math.max(1, this.concurrency - 1),
    });
  }

  async processFile(
    file: File,
    options: FileRetrieverProcessOptions = {},
  ): Promise<FileRetrieverResult> {
    const identity =
      options.cacheIdentity ??
      file.local?.sha256 ??
      createHash('sha256').update(file.fileData).digest('hex');
    const batches = this.batcher.split(file.local ?? file.fileData, {
      maxPages: this.maxPages,
      maxBytes: this.maxBytes,
      pageLimit: options.pageLimit,
    });
    const done: Array<{ startPage: number; pages: FileRetrieverPage[] }> = [];
    let completedPages = 0;
    let nextBatchIndex = 0;
    const emitCompletedBatch = createOrderedPageEmitter(options.context);
    await this.inParallel(batches, async (batch) => {
      const position = nextBatchIndex++;
      const result = await this.processBatch(file, batch, identity, options);
      done.push({ startPage: batch.startPage, pages: result.pages });
      completedPages += batch.pageCount;
      emitCompletedBatch(position, result.pages);
      await options.context?.progress(completedPages, 'pages');
    });
    done.sort((a, b) => a.startPage - b.startPage);
    const pages = done.flatMap((batch) =>
      batch.pages.map(
        (page) =>
          new FileRetrieverPage(
            page.text,
            batch.startPage + page.number,
            page.metadata,
          ),
      ),
    );
    return new FileRetrieverResult(pages, { batched: true });
  }

  // A document may fill every OCR slot of the process, but it never has more
  // batches waiting or running than there are slots: the next one is split
  // off only when one finishes. That bounds the batch bytes held per document
  // and lets another document's batch in after one of these, not after all.
  // A freed slot goes to a waiting interactive batch or page before any
  // background one.
  // After a failure nothing new starts; the batches already sent are awaited
  // so their results are saved for the retry.
  private async inParallel(
    batches: AsyncIterable<PdfBatch>,
    work: (batch: PdfBatch) => Promise<void>,
  ): Promise<void> {
    const running = new Set<Promise<void>>();
    const failures: unknown[] = [];
    try {
      for await (const batch of batches) {
        const task: Promise<void> = work(batch)
          .catch((error: unknown) => {
            failures.push(error);
          })
          .finally(() => running.delete(task));
        running.add(task);
        if (running.size >= this.concurrency) await Promise.race(running);
        if (failures.length > 0) break;
      }
    } finally {
      await Promise.all(running);
    }
    if (failures.length > 0) throw failures[0];
  }

  private async processBatch(
    file: File,
    batch: PdfBatch,
    identity: string,
    options: FileRetrieverProcessOptions,
  ): Promise<FileRetrieverResult> {
    const key = checkpointKey(identity, batch.startPage, batch.pageCount);
    const restored = await this.readCheckpoint(key, batch.pageCount, options);
    if (restored) return restored;
    const result = await this.readBatch(file, batch, identity, options);
    const normalized = validateResult(result, batch.pageCount);
    await options.context?.write(key, JSON.stringify(normalized));
    return normalized;
  }

  // The provider reads the text inside pictures in a separate step that
  // sometimes stalls for minutes, the more often the more pictures a request
  // holds, while the same request sent again usually answers in seconds
  // (measured 2026-12-07, AYC-2063). So a batch that timed out is not sent
  // again as a whole: each of its pages goes on its own, with a deadline short
  // enough to send a stalled page again. The marker lets a retry of the job
  // skip the whole-batch request and reuse the pages already read.
  private async readBatch(
    file: File,
    batch: PdfBatch,
    identity: string,
    options: FileRetrieverProcessOptions,
  ): Promise<FileRetrieverResult> {
    const marker = checkpointKey(
      `by-page:${identity}`,
      batch.startPage,
      batch.pageCount,
    );
    if ((await options.context?.read(marker)) === undefined) {
      try {
        return await this.request(file, batch.data, batch.pageCount, options);
      } catch (error) {
        if (!(error instanceof ProviderTimeoutError)) throw error;
        this.logger.warn(
          { startPage: batch.startPage, pages: batch.pageCount },
          'OCR batch timed out; reading its pages one by one',
        );
        await options.context?.write(marker, '1');
      }
    }
    return this.readPageByPage(file, batch, identity, options);
  }

  // Like the batches of a document, the pages of a batch are split off only
  // as slots free up. Every page is awaited, also after one failed or the
  // split itself failed, so the ones that answered are saved for the retry
  // and none still writes after the batch has been given up.
  private async readPageByPage(
    file: File,
    batch: PdfBatch,
    identity: string,
    options: FileRetrieverProcessOptions,
  ): Promise<FileRetrieverResult> {
    const reads: Array<Promise<PromiseSettledResult<FileRetrieverPage>>> = [];
    const running = new Set<Promise<unknown>>();
    const pages = this.batcher.split(batch.data, {
      maxPages: 1,
      maxBytes: this.maxBytes,
    });
    try {
      for await (const page of pages) {
        const key = checkpointKey(
          identity,
          batch.startPage + page.startPage,
          1,
        );
        const read = settled(this.readPage(file, page, key, options));
        const done = read.finally(() => running.delete(done));
        running.add(done);
        reads.push(read);
        if (running.size >= this.concurrency) await Promise.race(running);
      }
    } finally {
      await Promise.all(reads);
    }
    const results = await Promise.all(reads);
    const failed = results.find((read) => read.status === 'rejected');
    if (failed) throw failed.reason;
    return new FileRetrieverResult(
      results.map((read, index) => {
        const page = (read as PromiseFulfilledResult<FileRetrieverPage>).value;
        return new FileRetrieverPage(page.text, index + 1, page.metadata);
      }),
    );
  }

  private async readPage(
    file: File,
    page: PdfBatch,
    key: string,
    options: FileRetrieverProcessOptions,
  ): Promise<FileRetrieverPage> {
    const restored = await this.readCheckpoint(key, 1, options);
    if (restored) return restored.pages[0];
    for (let attempt = 1; ; attempt++) {
      try {
        const result = validateResult(
          await this.request(file, page.data, 1, options, this.pageTimeoutMs),
          1,
        );
        await options.context?.write(key, JSON.stringify(result));
        return result.pages[0];
      } catch (error) {
        const again =
          error instanceof ProviderTimeoutError && attempt < PAGE_ATTEMPTS;
        if (!again) throw error;
      }
    }
  }

  private request(
    file: File,
    data: Buffer,
    pageCount: number,
    options: FileRetrieverProcessOptions,
    timeoutMs?: number,
  ): Promise<FileRetrieverResult> {
    const priority = options.priority ?? OcrPriority.INTERACTIVE;
    const send = () =>
      this.slots.add(
        async () => {
          await assertProcessingActive(options.context);
          return this.billedOcr.call(options.billing, () =>
            this.ocr.processFile(new File(data, file.filename, file.fileType), {
              pageLimit: pageCount,
              priority,
              ...(timeoutMs === undefined ? {} : { timeoutMs }),
            }),
          );
        },
        { priority: QUEUE_PRIORITY[priority] },
      );
    return priority === OcrPriority.BACKGROUND
      ? this.backgroundShare.add(send)
      : send();
  }

  private async readCheckpoint(
    key: string,
    pageCount: number,
    options: FileRetrieverProcessOptions,
  ): Promise<FileRetrieverResult | null> {
    const saved = await options.context?.read(key);
    return saved === undefined ? null : this.restore(saved, pageCount);
  }

  // The checkpoint was written and validated by this handler; one that no
  // longer reads is a storage glitch, not a reason to fail the source on
  // every retry, so it counts as absent and the batch is redone.
  private restore(saved: string, count: number): FileRetrieverResult | null {
    try {
      return validateResult(JSON.parse(saved) as unknown, count);
    } catch (error) {
      this.logger.warn(
        { err: error as Error },
        'Ignoring an unreadable OCR checkpoint',
      );
      return null;
    }
  }
}

// A single-page request still unanswered after this long has stalled and is
// cheaper to send again than to wait for. All three attempts of a page
// together stay below the deadline of one whole-batch request (Mistral 120 s,
// ayunis-inference 310 s). A healthy Mistral page answers within a few
// seconds; ayunis-inference generates up to 8,192 tokens for a dense table,
// which takes up to about a minute under load (AYI-8).
const PAGE_TIMEOUT_MS: Record<OcrProvider, number> = {
  mistral: 30_000,
  ayunis: 60_000,
};
const PAGE_ATTEMPTS = 3;

async function settled<T>(work: Promise<T>): Promise<PromiseSettledResult<T>> {
  const [result] = await Promise.allSettled([work]);
  return result;
}

function checkpointKey(
  identity: string,
  startPage: number,
  pageCount: number,
): string {
  return createHash('sha256')
    .update(`ocr-v1:${identity}:${startPage}:${pageCount}`)
    .digest('hex');
}

// Batches answer in any order; their pages are handed on once every batch
// before them has answered.
function createOrderedPageEmitter(
  context?: ProcessingContext,
): (position: number, pages: FileRetrieverPage[]) => void {
  const pendingBatches = new Map<number, string[]>();
  let nextBatchToEmit = 0;
  return (position, pages) => {
    if (!context?.onPagesExtracted) return;
    pendingBatches.set(
      position,
      pages.map((page) => page.text),
    );
    for (
      let texts = pendingBatches.get(nextBatchToEmit);
      texts;
      texts = pendingBatches.get(nextBatchToEmit)
    ) {
      pendingBatches.delete(nextBatchToEmit++);
      context.onPagesExtracted(texts);
    }
  };
}

function positive(value: number): number {
  if (!Number.isSafeInteger(value) || value < 1)
    throw new Error('Invalid OCR batch configuration');
  return value;
}

function validateResult(result: unknown, count: number): FileRetrieverResult {
  if (
    typeof result !== 'object' ||
    result === null ||
    !('pages' in result) ||
    !Array.isArray(result.pages) ||
    result.pages.length !== count
  ) {
    throw new UnprocessableDocumentError(
      'OCR batch did not return every page',
      { expectedPages: count },
    );
  }
  const pages = result.pages.map((page: unknown, index: number) => {
    if (
      typeof page !== 'object' ||
      page === null ||
      !('text' in page) ||
      typeof page.text !== 'string' ||
      !('number' in page) ||
      page.number !== index + 1
    ) {
      throw new UnprocessableDocumentError('Invalid OCR batch page order');
    }
    return new FileRetrieverPage(
      page.text,
      page.number,
      pageMetadata('metadata' in page ? page.metadata : undefined),
    );
  });
  return new FileRetrieverResult(pages);
}

function pageMetadata(value: unknown): Record<string, unknown> {
  if (value === undefined) return {};
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    throw new UnprocessableDocumentError('Invalid OCR batch page metadata');
  return value as Record<string, unknown>;
}
