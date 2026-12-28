import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PDFDocument } from 'pdf-lib';
import { BatchedPdfOcrHandler } from './batched-pdf-ocr.handler';
import { QpdfPdfBatcherAdapter } from 'src/domain/retrievers/file-retrievers/infrastructure/adapters/qpdf-pdf-batcher.adapter';
import { File } from 'src/domain/retrievers/file-retrievers/domain/file.entity';
import type { PdfBatcherPort } from 'src/domain/retrievers/file-retrievers/application/ports/pdf-batcher.port';
import type { FileRetrieverProcessOptions } from 'src/domain/retrievers/file-retrievers/application/ports/file-retriever.handler.port';
import {
  ProviderServerError,
  ProviderTimeoutError,
} from 'src/common/errors/provider.errors';
import {
  FileRetrieverPage,
  FileRetrieverResult,
} from 'src/domain/retrievers/file-retrievers/domain/file-retriever-result.entity';
import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { BilledOcrCaller } from './billed-ocr-caller.service';
import { OcrPriority } from 'src/domain/retrievers/file-retrievers/domain/value-objects/ocr-priority.enum';
import type { OcrProvider } from 'src/config/retrieval.config';

const PROVIDER = { provider: 'mistral' };

// Without a `billing` option the calls are made unbilled.
const UNBILLED = new BilledOcrCaller({} as never, {} as never, {} as never);

function ocrResponse(result: FileRetrieverResult) {
  return {
    result,
    usage: {
      provider: ModelProvider.MISTRAL,
      modelName: 'mistral-ocr',
      pages: null,
    },
  };
}

// The checkpoint store accepts nothing but SHA-256 hex keys.
function storable(key: string): string {
  if (!/^[a-f0-9]{64}$/.test(key)) throw new Error('Invalid checkpoint key');
  return key;
}

async function pdfWithPages(count: number): Promise<File> {
  const pdf = await PDFDocument.create();
  for (let i = 0; i < count; i++) pdf.addPage([300 + i, 400]);
  return new File(
    Buffer.from(await pdf.save()),
    'building-permit.pdf',
    'application/pdf',
  );
}

describe('batched PDF OCR when a request times out', () => {
  const cache = new Map<string, string>();
  const context = {
    read: async (key: string) => cache.get(storable(key)),
    write: async (key: string, value: string) => {
      cache.set(storable(key), value);
    },
    isActive: async () => true,
    progress: () => Promise.resolve(),
  };
  let requests: Array<{
    widths: number[];
    timeoutMs?: number;
    priority?: OcrPriority;
  }>;
  let fails: (widths: number[], attempt: number) => Error | undefined;

  function handler(ocrProvider?: OcrProvider) {
    const ocr = {
      processFile: async (
        file: File,
        options?: FileRetrieverProcessOptions,
      ) => {
        const pdf = await PDFDocument.load(file.fileData);
        const widths = pdf.getPages().map((page) => page.getWidth());
        const attempt = requests.filter(
          (request) => request.widths.join() === widths.join(),
        ).length;
        requests.push({
          widths,
          timeoutMs: options?.timeoutMs,
          priority: options?.priority,
        });
        const failure = fails(widths, attempt);
        if (failure) throw failure;
        return ocrResponse(
          new FileRetrieverResult(
            widths.map(
              (width, i) => new FileRetrieverPage(`Page width ${width}`, i + 1),
            ),
          ),
        );
      },
    };
    const config = new ConfigService({
      retrieval: { ocrBatchPages: 4, ocrProvider },
    });
    return new BatchedPdfOcrHandler(
      new QpdfPdfBatcherAdapter(config),
      ocr,
      UNBILLED,
      config,
    );
  }

  const isWholeBatch = (widths: number[]) => widths.length > 1;

  beforeEach(() => {
    cache.clear();
    requests = [];
    fails = () => undefined;
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });

  afterEach(() => jest.restoreAllMocks());

  it.each([OcrPriority.INTERACTIVE, OcrPriority.BACKGROUND])(
    'reads the pages of a timed-out %s batch one by one, with its priority, instead of failing the document',
    async (priority) => {
      fails = (widths) =>
        isWholeBatch(widths) ? new ProviderTimeoutError(PROVIDER) : undefined;

      const result = await handler().processFile(await pdfWithPages(4), {
        context,
        priority,
      });

      expect(result.pages.map((page) => [page.number, page.text])).toEqual([
        [1, 'Page width 300'],
        [2, 'Page width 301'],
        [3, 'Page width 302'],
        [4, 'Page width 303'],
      ]);
      expect(
        requests.filter(({ widths }) => isWholeBatch(widths)),
      ).toHaveLength(1);
      expect(requests.map((request) => request.priority)).toEqual(
        Array(5).fill(priority),
      );
    },
  );

  // ayunis-inference generates up to 8,192 tokens for a dense table, which
  // takes up to about a minute under load; Mistral's 30 s would cut it off.
  it.each([
    ['mistral', 30_000],
    ['ayunis', 60_000],
  ] as const)(
    'gives single pages of %s OCR a shorter deadline than a whole batch (%d ms)',
    async (ocrProvider, pageDeadlineMs) => {
      fails = (widths) =>
        isWholeBatch(widths) ? new ProviderTimeoutError(PROVIDER) : undefined;

      await handler(ocrProvider).processFile(await pdfWithPages(4), {
        context,
      });

      const [whole, ...pages] = requests;
      expect(whole.timeoutMs).toBeUndefined();
      expect(pages.map(({ timeoutMs }) => timeoutMs)).toEqual(
        Array(4).fill(pageDeadlineMs),
      );
    },
  );

  it('sends a page that timed out again, up to three times', async () => {
    fails = (widths, attempt) => {
      if (isWholeBatch(widths)) return new ProviderTimeoutError(PROVIDER);
      return widths[0] === 302 && attempt < 2
        ? new ProviderTimeoutError(PROVIDER)
        : undefined;
    };

    const result = await handler().processFile(await pdfWithPages(4), {
      context,
    });

    expect(result.pages).toHaveLength(4);
    expect(requests.filter(({ widths }) => widths[0] === 302)).toHaveLength(3);
  });

  it('fails with the timeout once a page timed out three times, keeping the other pages for the retry', async () => {
    fails = (widths) =>
      isWholeBatch(widths) || widths[0] === 302
        ? new ProviderTimeoutError(PROVIDER)
        : undefined;
    const file = await pdfWithPages(4);

    await expect(
      handler().processFile(file, { context }),
    ).rejects.toBeInstanceOf(ProviderTimeoutError);
    expect(requests.filter(({ widths }) => widths[0] === 302)).toHaveLength(3);

    requests = [];
    fails = () => undefined;
    const result = await handler().processFile(file, { context });

    expect(result.pages.map((page) => page.text)).toEqual([
      'Page width 300',
      'Page width 301',
      'Page width 302',
      'Page width 303',
    ]);
    expect(requests.map(({ widths }) => widths)).toEqual([[302]]);
  });

  it('retries a single-page document with the shorter deadline', async () => {
    fails = (_, attempt) =>
      attempt === 0 ? new ProviderTimeoutError(PROVIDER) : undefined;

    const result = await handler().processFile(await pdfWithPages(1), {
      context,
    });

    expect(result.pages.map((page) => page.text)).toEqual(['Page width 300']);
    expect(requests.map(({ timeoutMs }) => timeoutMs)).toEqual([
      undefined,
      30_000,
    ]);
  });

  it('does not split a batch that failed for another reason', async () => {
    fails = () => new ProviderServerError(PROVIDER);

    await expect(
      handler().processFile(await pdfWithPages(4), { context }),
    ).rejects.toBeInstanceOf(ProviderServerError);
    expect(requests).toHaveLength(1);
  });
  it('waits for the page requests it started when splitting the batch fails', async () => {
    const splitFailure = new Error('qpdf could not split the batch');
    const page = (await pdfWithPages(1)).fileData;
    const batcher: PdfBatcherPort = {
      pageCount: async () => 2,
      async *split(source, limits) {
        yield { data: source as Buffer, startPage: 0, pageCount: 1 };
        if (limits.maxPages === 1) throw splitFailure;
      },
    };
    let releasePage!: () => void;
    let pageRequestFinished = false;
    const ocr = {
      processFile: async (
        _file: File,
        options?: FileRetrieverProcessOptions,
      ) => {
        if (options?.timeoutMs === undefined)
          throw new ProviderTimeoutError(PROVIDER);
        await new Promise<void>((resolve) => (releasePage = resolve));
        pageRequestFinished = true;
        return ocrResponse(
          new FileRetrieverResult([new FileRetrieverPage('Permit', 1)]),
        );
      },
    };
    const config = new ConfigService({ retrieval: { ocrConcurrency: 4 } });
    let settledWhilePageWasPending: boolean | undefined;

    const outcome = new BatchedPdfOcrHandler(batcher, ocr, UNBILLED, config)
      .processFile(new File(page, 'building-permit.pdf', 'application/pdf'), {
        context,
      })
      .catch((error: unknown) => {
        settledWhilePageWasPending = !pageRequestFinished;
        return error;
      });
    await new Promise((resolve) => setTimeout(resolve, 50));
    releasePage();

    expect(await outcome).toBe(splitFailure);
    expect(settledWhilePageWasPending).toBe(false);
  });
});
