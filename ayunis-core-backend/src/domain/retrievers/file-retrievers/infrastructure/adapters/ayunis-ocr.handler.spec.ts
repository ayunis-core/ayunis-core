import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test, type TestingModule } from '@nestjs/testing';
import { ClsModule } from 'nestjs-cls';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { ContextModule } from 'src/common/context/context.module';
import { ContextService } from 'src/common/context/services/context.service';
import type { ProcessingContext } from 'src/common/types/processing-context';
import retrievalConfig from 'src/config/retrieval.config';
import { TranscribeRecordingUseCase } from 'src/domain/transcriptions/application/use-cases/transcribe-recording/transcribe-recording.use-case';
import { TranscriptionsModule } from 'src/domain/transcriptions/transcriptions.module';
import { UsageModule } from 'src/domain/usage/usage.module';
import { PlatformConfigModule } from 'src/iam/platform-config/platform-config.module';
import { QuotasModule } from 'src/iam/quotas/quotas.module';
import { BilledOcrCaller } from 'src/domain/retrievers/file-retrievers/application/services/billed-ocr-caller.service';
import { RetrieveFileContentCommand } from 'src/domain/retrievers/file-retrievers/application/use-cases/retrieve-file-content/retrieve-file-content.command';
import { RetrieveFileContentUseCase } from 'src/domain/retrievers/file-retrievers/application/use-cases/retrieve-file-content/retrieve-file-content.use-case';
import { FileRetrieverModule } from 'src/domain/retrievers/file-retrievers/file-retriever.module';
import { FileRetrievalFailedError } from 'src/domain/retrievers/file-retrievers/application/file-retriever.errors';
import type { CollectUsageCommand } from 'src/domain/usage/application/use-cases/collect-usage/collect-usage.command';
import { PageConsumption } from 'src/domain/usage/domain/consumptions/page-consumption';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import { PaidCallBilling } from 'src/iam/quotas/application/services/paid-call-billing.service';
import { AdmitPaidCallUseCase } from 'src/iam/quotas/application/use-cases/admit-paid-call/admit-paid-call.use-case';
import { RecordPaidCallUseCase } from 'src/iam/quotas/application/use-cases/record-paid-call/record-paid-call.use-case';
import type { UUID } from 'crypto';
import * as generatedClient from 'src/common/clients/ayunis-inference/generated/ayunisInference';
import { OcrPriority } from 'src/domain/retrievers/file-retrievers/domain/value-objects/ocr-priority.enum';

const TOKEN = 'inference-token';
const BILLING = {
  organizationId: '00000000-0000-0000-0000-0000000000a1' as UUID,
  attribution: Attribution.user('00000000-0000-0000-0000-0000000000b2'),
  category: UsageCategory.DOCUMENT_PROCESSING,
};

interface OcrCall {
  authorization: string | undefined;
  model: string;
  priority: string | undefined;
  firstPage: number;
  pageCount: number;
}

type Respond = (call: OcrCall) => { status: number; body: unknown };

// Each page is as wide as 1000 plus its page number, so the stub can tell
// which original page it was sent.
async function scannedPdf(pageCount: number): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  for (let page = 1; page <= pageCount; page++) pdf.addPage([1000 + page, 800]);
  return Buffer.from(await pdf.save());
}

async function pdfWithTextLayer(): Promise<Buffer> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  pdf
    .addPage([600, 800])
    .drawText('Beschluss des Gemeinderats zur Haushaltssatzung', {
      font,
      size: 12,
      x: 40,
      y: 700,
    });
  return Buffer.from(await pdf.save());
}

function memoryContext(): ProcessingContext {
  const saved = new Map<string, string>();
  return {
    read: async (key) => saved.get(key),
    write: async (key, value) => {
      saved.set(key, value);
    },
    isActive: async () => true,
    progress: async () => undefined,
  };
}

function pagesAnswer({ firstPage, pageCount }: OcrCall) {
  return {
    status: 200,
    body: {
      pages: Array.from({ length: pageCount }, (_, index) => ({
        page: index + 1,
        markdown: `# Seite ${firstPage + index}`,
      })),
      usage: { pages: pageCount },
    },
  };
}

// Transcription and usage recording need a database; these documents are
// never transcribed, and billed OCR records into `recorded`.
@Module({
  imports: [ContextModule],
  providers: [{ provide: TranscribeRecordingUseCase, useValue: {} }],
  exports: [TranscribeRecordingUseCase],
})
class UnusedTranscriptionsModule {}

@Module({})
class UnusedBillingModule {}

describe('OCR through ayunis-inference (OCR_PROVIDER=ayunis)', () => {
  let server: Server;
  let baseUrl: string;
  let module: TestingModule;
  let calls: OcrCall[];
  let respond: Respond;
  let recorded: CollectUsageCommand[];
  const env = { ...process.env };

  beforeAll(async () => {
    server = createServer((req, res) => {
      let raw = '';
      req.on('data', (chunk: Buffer) => (raw += chunk.toString()));
      req.on('end', () => {
        void (async () => {
          const body = JSON.parse(raw) as {
            model: string;
            document: string;
            priority?: string;
          };
          const pdf = await PDFDocument.load(
            Buffer.from(body.document, 'base64'),
          );
          const call = {
            authorization: req.headers.authorization,
            model: body.model,
            priority: body.priority,
            firstPage: pdf.getPage(0).getWidth() - 1000,
            pageCount: pdf.getPageCount(),
          };
          calls.push(call);
          const answer = req.url === '/ocr' ? respond(call) : { status: 404 };
          res.writeHead(answer.status, { 'content-type': 'application/json' });
          res.end(JSON.stringify('body' in answer ? answer.body : {}));
        })();
      });
    });
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', resolve),
    );
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    const retrieval = {
      ocrProvider: 'ayunis',
      mistral: { apiKey: undefined },
      processingMaxPdfPages: 1000,
    };
    const paidCalls = new PaidCallBilling(
      { ensureCreditsAvailable: async () => undefined } as never,
      {
        execute: async (command: CollectUsageCommand) => {
          recorded.push(command);
        },
      } as never,
    );
    module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ retrieval })],
        }),
        ClsModule.forRoot({ global: true }),
        FileRetrieverModule,
      ],
    })
      .overrideModule(TranscriptionsModule)
      .useModule(UnusedTranscriptionsModule)
      .overrideModule(UsageModule)
      .useModule(UnusedBillingModule)
      .overrideModule(QuotasModule)
      .useModule(UnusedBillingModule)
      .overrideModule(PlatformConfigModule)
      .useModule(UnusedBillingModule)
      .overrideProvider(BilledOcrCaller)
      .useValue(
        new BilledOcrCaller(
          {
            execute: async () => ({
              transcriptionEurPerMinute: null,
              ocrEurPerPage: 0.01,
            }),
          } as never,
          new AdmitPaidCallUseCase(paidCalls),
          new RecordPaidCallUseCase(paidCalls),
        ),
      )
      .overrideProvider(retrievalConfig.KEY)
      .useValue(retrieval)
      .overrideProvider(ConfigService)
      .useValue(new ConfigService({ retrieval }))
      .overrideProvider(ContextService)
      .useValue({ get: () => 'd6587ae0-6cb6-41f3-a934-9b85fe7c3c55' })
      .compile();
  });

  afterAll(async () => {
    process.env = env;
    await module.close();
    await new Promise((resolve) => server.close(resolve));
  });

  beforeEach(() => {
    process.env = {
      ...env,
      AYUNIS_INFERENCE_BASE_URL: baseUrl,
      AYUNIS_INFERENCE_AUTH_TOKEN: TOKEN,
    };
    calls = [];
    respond = pagesAnswer;
    recorded = [];
  });

  afterEach(() => jest.restoreAllMocks());

  const retrieve = (
    fileData: Buffer,
    options: Partial<RetrieveFileContentCommand> = {},
  ) =>
    module.get(RetrieveFileContentUseCase).execute(
      new RetrieveFileContentCommand({
        fileData,
        fileName: 'ratsprotokoll.pdf',
        fileType: 'application/pdf',
        ...options,
      }),
    );

  it('reads a 45-page PDF in batches through /ocr with the bearer token and model ayunis-ocr, keeping every page number', async () => {
    const result = await retrieve(await scannedPdf(45));

    expect(
      calls
        .map(({ firstPage, pageCount }) => [firstPage, pageCount])
        .sort(([a], [b]) => a - b),
    ).toEqual([
      [1, 20],
      [21, 20],
      [41, 5],
    ]);
    for (const call of calls) {
      expect(call.authorization).toBe(`Bearer ${TOKEN}`);
      expect(call.model).toBe('ayunis-ocr');
    }
    expect(result.pages.map((page) => page.number)).toEqual(
      Array.from({ length: 45 }, (_, index) => index + 1),
    );
    expect(result.pages.map((page) => page.text)).toEqual(
      Array.from({ length: 45 }, (_, index) => `# Seite ${index + 1}`),
    );
  });

  it.each([
    ['a chat upload', 'interactive', OcrPriority.INTERACTIVE],
    ['a background caller', 'background', OcrPriority.BACKGROUND],
    ['a caller that names no priority', 'interactive', undefined],
  ])(
    'sends every /ocr request of %s with priority %s',
    async (_caller, sent, ocrPriority) => {
      await retrieve(await scannedPdf(45), { ocrPriority });

      expect(calls.map((call) => call.priority)).toEqual([sent, sent, sent]);
    },
  );

  // The service cuts an interactive request at 300 s and a background one,
  // which waits behind interactive pages, at 900 s. A client deadline below
  // that would cut a waiting background batch and read its pages one by one.
  it.each([
    [OcrPriority.INTERACTIVE, 300_000],
    [OcrPriority.BACKGROUND, 900_000],
  ])(
    'waits for a whole %s batch until after the service gave up on it (%d ms)',
    async (ocrPriority, serviceTimeoutMs) => {
      const deadlines: Array<number | undefined> = [];
      const client = generatedClient.getAyunisInference();
      jest.spyOn(generatedClient, 'getAyunisInference').mockReturnValue({
        ...client,
        ocr: (request, options) => {
          deadlines.push(options?.timeout);
          return client.ocr(request, options);
        },
      });

      await retrieve(await scannedPdf(3), { ocrPriority });

      expect(deadlines).toHaveLength(1);
      expect(deadlines[0]).toBeGreaterThan(serviceTimeoutMs);
      expect(deadlines[0]).toBeLessThanOrEqual(serviceTimeoutMs + 10_000);
    },
  );

  it.each([
    [OcrPriority.INTERACTIVE, 30_000],
    [OcrPriority.BACKGROUND, 910_000],
  ])(
    'reads the pages of a %s batch the service gave up on one by one, each with a deadline of %d ms',
    async (ocrPriority, pageDeadlineMs) => {
      const deadlines: Array<number | undefined> = [];
      const client = generatedClient.getAyunisInference();
      jest.spyOn(generatedClient, 'getAyunisInference').mockReturnValue({
        ...client,
        ocr: (request, options) => {
          deadlines.push(options?.timeout);
          return client.ocr(request, options);
        },
      });
      respond = (call) =>
        call.pageCount > 1
          ? { status: 504, body: { detail: 'Backend timed out' } }
          : pagesAnswer(call);

      const result = await retrieve(await scannedPdf(3), { ocrPriority });

      expect(result.pages.map((page) => page.text)).toEqual([
        '# Seite 1',
        '# Seite 2',
        '# Seite 3',
      ]);
      expect(calls.map((call) => call.priority)).toEqual(
        Array(4).fill(ocrPriority),
      );
      expect(deadlines.slice(1)).toEqual([
        pageDeadlineMs,
        pageDeadlineMs,
        pageDeadlineMs,
      ]);
    },
  );

  it('reports an ayunis-inference server error as a provider outage, and a retry only sends the batches that were not saved', async () => {
    const pdf = await scannedPdf(45);
    const context = memoryContext();
    respond = (call) =>
      call.firstPage === 41
        ? { status: 503, body: { detail: 'Backend overloaded; retry later' } }
        : pagesAnswer(call);

    await expect(
      retrieve(pdf, { processingContext: context }),
    ).rejects.toMatchObject({ code: 'PROVIDER_UNAVAILABLE_SERVER_AYUNIS' });

    calls = [];
    respond = pagesAnswer;
    const result = await retrieve(pdf, { processingContext: context });

    expect(calls.map((call) => [call.firstPage, call.pageCount])).toEqual([
      [41, 5],
    ]);
    expect(result.pages).toHaveLength(45);
    expect(result.pages[44]).toMatchObject({ number: 45, text: '# Seite 45' });
  });

  it('reports an unreachable ayunis-inference as a provider connection failure', async () => {
    process.env.AYUNIS_INFERENCE_BASE_URL = 'http://127.0.0.1:1';

    await expect(retrieve(await scannedPdf(1))).rejects.toMatchObject({
      code: 'PROVIDER_UNAVAILABLE_CONNECTION_AYUNIS',
    });
  });

  it.each(['pdf_unreadable', 'pdf_password_protected', 'base64_decode'])(
    'parses the PDF locally when /ocr rejects it as %s',
    async (type) => {
      respond = () => ({
        status: 422,
        body: { detail: [{ loc: ['body', 'document'], type }] },
      });

      const result = await retrieve(await pdfWithTextLayer());

      expect(calls).toHaveLength(1);
      expect(result.pages.map((page) => page.text).join('\n')).toContain(
        'Beschluss des Gemeinderats zur Haushaltssatzung',
      );
    },
  );

  it.each([
    [401, { detail: 'Invalid bearer token' }],
    [404, { detail: 'Unknown model' }],
    [413, { detail: 'Document has 21 pages, more than 20' }],
    [422, { detail: [{ loc: ['body', 'model'], type: 'missing' }] }],
  ])(
    'treats a %s from /ocr as our own error, not a document to parse locally',
    async (status, body) => {
      respond = () => ({ status, body });

      await expect(retrieve(await pdfWithTextLayer())).rejects.toMatchObject({
        code: 'UNEXPECTED_ERROR',
      });
    },
  );

  describe('billed', () => {
    const billedPages = () =>
      recorded.map(({ consumption }) => (consumption as PageConsumption).pages);
    const withoutUsage: Respond = (call) => {
      const { status, body } = pagesAnswer(call);
      return { status, body: { pages: body.pages } };
    };

    it('bills the pages /ocr reports, not the pages it returned', async () => {
      respond = (call) => {
        const answer = pagesAnswer(call);
        return {
          ...answer,
          body: { ...answer.body, usage: { pages: call.pageCount + 2 } },
        };
      };

      await retrieve(await scannedPdf(45), { billing: BILLING });

      expect(billedPages().sort((a, b) => a - b)).toEqual([7, 22, 22]);
      for (const { consumption } of recorded) {
        expect(consumption).toMatchObject({
          eurPerPage: 0.01,
          providerModel: { provider: 'ayunis', modelName: 'ayunis-ocr' },
        });
      }
    });

    it('fails a billed call whose /ocr answer reports no usage instead of handing out its pages', async () => {
      respond = withoutUsage;

      await expect(
        retrieve(await scannedPdf(3), { billing: BILLING }),
      ).rejects.toBeInstanceOf(FileRetrievalFailedError);
      expect(recorded).toHaveLength(0);
    });

    it('reads an unbilled document even when /ocr reports no usage', async () => {
      respond = withoutUsage;

      const result = await retrieve(await scannedPdf(3));

      expect(result.pages.map((page) => page.text)).toEqual([
        '# Seite 1',
        '# Seite 2',
        '# Seite 3',
      ]);
      expect(recorded).toHaveLength(0);
    });
  });
});
