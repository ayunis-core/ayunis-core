import { ModelProvider } from 'src/domain/models/domain/value-objects/model-provider.enum';
import { EmbeddingDimensions } from 'src/domain/models/domain/value-objects/embedding-dimensions.enum';
import { PreparedContentEmbeddings } from 'src/domain/rag/indexers/application/models/prepared-content-embeddings.model';
import { StoredFileMismatchError } from 'src/domain/sources/application/sources.errors';
import { ProcessingDeferredError } from 'src/domain/sources/application/models/document-to-process.model';
import {
  ProviderRequestRejectedError,
  ProviderServerError,
} from 'src/common/errors/provider.errors';
import type { UUID } from 'crypto';
import type { Job } from 'bullmq';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';
import { TextType } from 'src/domain/sources/domain/source-type.enum';
import { FileType } from 'src/domain/sources/domain/source-type.enum';
import { FileSource } from 'src/domain/sources/domain/sources/text-source.entity';
import type { DocumentProcessingJobData } from 'src/domain/sources/application/ports/document-processing.port';
import {
  FileTooLargeError,
  TooManyPagesError,
} from 'src/domain/retrievers/file-retrievers/application/file-retriever.errors';
import type { DocumentToProcess } from 'src/domain/sources/application/models/document-to-process.model';
import { ProcessDocumentUseCase } from './process-document.use-case';
import { ProcessDocumentCommand } from './process-document.command';
import { StaleProcessingCleanupTask } from 'src/domain/sources/infrastructure/tasks/stale-processing-cleanup.task';
import { SourceProcessingHeartbeatService } from 'src/domain/sources/application/services/source-processing-heartbeat.service';
import { RecordingTranscriptExtractor } from 'src/domain/sources/application/services/recording-transcript-extractor.service';
import { DocumentTextExtractor } from 'src/domain/sources/application/services/document-text-extractor.service';
import { OcrPriority } from 'src/domain/retrievers/file-retrievers/domain/value-objects/ocr-priority.enum';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { UsageCategory } from 'src/domain/usage/domain/value-objects/usage-category.enum';
import { CreditBudgetExceededError } from 'src/iam/subscriptions/application/subscription.errors';

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const SOURCE_ID = '00000000-0000-0000-0000-000000000001' as UUID;
const ORG_ID = '00000000-0000-0000-0000-000000000010' as UUID;
const USER_ID = '00000000-0000-0000-0000-000000000020' as UUID;
const MINIO_PATH = `${ORG_ID}/processing/${SOURCE_ID}/doc.pdf`;

function makeJobData(
  overrides?: Partial<DocumentProcessingJobData>,
): DocumentProcessingJobData {
  return {
    sourceId: SOURCE_ID,
    orgId: ORG_ID,
    userId: USER_ID,
    minioPath: MINIO_PATH,
    fileName: 'doc.pdf',
    fileType: 'application/pdf',
    ...overrides,
  };
}

function makeSource(status = SourceStatus.PROCESSING): FileSource {
  return new FileSource({
    id: SOURCE_ID,
    name: 'doc.pdf',
    type: TextType.FILE,
    fileType: FileType.PDF,
    knowledgeBaseId: null,
    status,
    processingStartedAt: new Date(),
  });
}

function makeJob(
  overrides?: Partial<Job<DocumentProcessingJobData>>,
): Job<DocumentProcessingJobData> {
  return {
    data: makeJobData(),
    id: 'job-1',
    attemptsMade: 0,
    opts: { attempts: 3 },
    updateProgress: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  } as unknown as Job<DocumentProcessingJobData>;
}

/* ------------------------------------------------------------------ */
/*  Mocks                                                              */
/* ------------------------------------------------------------------ */

const retrieveFileContentUseCase = {
  execute: jest.fn().mockResolvedValue({ pages: [{ text: 'hello world' }] }),
};

const preflightCheckUseCase = {
  execute: jest.fn().mockResolvedValue(undefined),
};

const splitTextUseCase = {
  execute: jest.fn().mockReturnValue({
    chunks: [{ text: 'hello world', metadata: { start: 0 } }],
  }),
};

const storedFiles = {
  read: jest.fn().mockResolvedValue(Buffer.from('pdf-bytes')),
  readRetained: jest.fn().mockResolvedValue(Buffer.from('pdf-bytes')),
  readToFile: jest.fn().mockResolvedValue({ size: 1234, sha256: 'abc' }),
  readRetainedToFile: jest
    .fn()
    .mockResolvedValue({ size: 1234, sha256: 'abc' }),
};

const deleteObjectUseCase = { execute: jest.fn().mockResolvedValue(undefined) };

const checkpoints = {
  create: jest.fn<
    undefined,
    [unknown, unknown, unknown, (texts: string[]) => void]
  >(() => undefined),
  cleanup: jest.fn().mockResolvedValue(undefined),
};

const EMBEDDED_EARLY = new PreparedContentEmbeddings(
  {
    id: ORG_ID,
    name: 'mistral-embed',
    provider: ModelProvider.MISTRAL,
    dimensions: EmbeddingDimensions.DIMENSION_1024,
  },
  new Map([['hello world', [0.1, 0.2]]]),
);
const early = {
  appendPages: jest.fn(),
  finish: jest.fn().mockResolvedValue(EMBEDDED_EARLY),
};
const earlyEmbedding = { start: jest.fn(() => early) };

const sourceRepository = {
  findById: jest.fn(),
  save: jest.fn().mockImplementation((s: unknown) => Promise.resolve(s)),
  refreshProcessingHeartbeat: jest.fn().mockResolvedValue(true),
  saveProcessingTextSourceContent: jest
    .fn<Promise<unknown>, [unknown, { text: string }]>()
    .mockResolvedValue(undefined),
  updateStatusConditionally: jest.fn(),
};

const spreadsheetParser = {
  parseWorkbook: jest.fn(),
  parseCsv: jest.fn(),
};

const helper = {
  index: jest.fn().mockResolvedValue(undefined),
  markFailed: jest.fn().mockResolvedValue(undefined),
  cleanupIndex: jest.fn().mockResolvedValue(undefined),
  reindexIfModelChanged: jest.fn().mockResolvedValue(undefined),
};

const transcribeRecordingUseCase = { execute: jest.fn() };

const transcriptContent = { save: jest.fn().mockResolvedValue(true) };
const embeddingBilling = {
  start: jest.fn<unknown, [unknown]>(() => undefined),
};
const eventEmitter = { emitAsync: jest.fn().mockResolvedValue([]) };

/* ------------------------------------------------------------------ */
/*  Tests                                                              */
/* ------------------------------------------------------------------ */

describe('ProcessDocumentUseCase', () => {
  let useCase: ProcessDocumentUseCase;

  // Ends the job the way its consumer does.
  async function process(
    job: Job<DocumentProcessingJobData>,
    document: DocumentToProcess = job.data,
    attribution: Attribution | null = Attribution.user(job.data.userId),
  ): Promise<void> {
    const { failure } = await useCase.execute(
      new ProcessDocumentCommand({ job, document, attribution }),
    );
    if (failure) throw failure;
  }

  beforeEach(() => {
    jest.clearAllMocks();
    sourceRepository.refreshProcessingHeartbeat.mockResolvedValue(true);
    sourceRepository.saveProcessingTextSourceContent.mockResolvedValue(true);

    useCase = new ProcessDocumentUseCase(
      new DocumentTextExtractor(
        retrieveFileContentUseCase as never,
        preflightCheckUseCase as never,
        storedFiles as never,
        spreadsheetParser as never,
        { tempDirectory: undefined } as never,
      ),
      splitTextUseCase as never,
      deleteObjectUseCase as never,
      sourceRepository as never,
      helper as never,
      new SourceProcessingHeartbeatService(sourceRepository as never),
      checkpoints as never,
      earlyEmbedding as never,
      new RecordingTranscriptExtractor(
        storedFiles as never,
        transcribeRecordingUseCase as never,
        { tempDirectory: undefined } as never,
      ),
      transcriptContent as never,
      embeddingBilling as never,
      eventEmitter as never,
    );
  });

  it('hands an embedding outage back to a caller that backs off, without failing the source on its last attempt', async () => {
    sourceRepository.findById.mockResolvedValue(makeSource());
    helper.index.mockRejectedValueOnce(
      new ProviderServerError({ provider: 'mistral', upstreamStatus: 503 }),
    );

    await expect(
      process(
        makeJob({ attemptsMade: 2 } as never),
        {
          ...makeJobData(),
          deferProviderOutages: true,
        },
        null,
      ),
    ).rejects.toBeInstanceOf(ProcessingDeferredError);
    expect(helper.markFailed).not.toHaveBeenCalled();
    expect(checkpoints.cleanup).not.toHaveBeenCalled();
  });

  it('hands a refusal for used-up credits back to a caller that waits for credits, instead of failing the source', async () => {
    sourceRepository.findById.mockResolvedValue(makeSource());
    helper.index.mockRejectedValueOnce(new CreditBudgetExceededError());

    await expect(
      process(
        makeJob(),
        { ...makeJobData(), deferCreditExhaustion: true },
        null,
      ),
    ).rejects.toBeInstanceOf(ProcessingDeferredError);
    expect(helper.markFailed).not.toHaveBeenCalled();
    expect(checkpoints.cleanup).not.toHaveBeenCalled();
  });

  it('fails a source on used-up credits for a caller that only backs off from outages', async () => {
    sourceRepository.findById.mockResolvedValue(makeSource());
    helper.index.mockRejectedValueOnce(new CreditBudgetExceededError());

    await process(
      makeJob(),
      { ...makeJobData(), deferProviderOutages: true },
      null,
    );
    expect(helper.markFailed).toHaveBeenCalled();
  });

  it('fails a source the provider rejects even for a caller that backs off from outages', async () => {
    sourceRepository.findById.mockResolvedValue(makeSource());
    helper.index.mockRejectedValueOnce(
      new ProviderRequestRejectedError({
        provider: 'mistral',
        upstreamStatus: 400,
      }),
    );

    await expect(
      process(
        makeJob(),
        {
          ...makeJobData(),
          deferProviderOutages: true,
        },
        null,
      ),
    ).rejects.not.toBeInstanceOf(ProcessingDeferredError);
    expect(helper.markFailed).toHaveBeenCalled();
  });

  it('cleans saved results when a resumed source has already failed', async () => {
    sourceRepository.findById.mockResolvedValue(
      makeSource(SourceStatus.FAILED),
    );
    await process(makeJob());
    expect(checkpoints.cleanup).toHaveBeenCalledWith(ORG_ID, SOURCE_ID);
    expect(retrieveFileContentUseCase.execute).not.toHaveBeenCalled();
  });

  it('does not index when deletion wins the final content update', async () => {
    sourceRepository.findById.mockResolvedValue(makeSource());
    sourceRepository.saveProcessingTextSourceContent.mockResolvedValueOnce(
      false,
    );
    await process(makeJob());
    expect(helper.index).not.toHaveBeenCalled();
    expect(sourceRepository.updateStatusConditionally).not.toHaveBeenCalled();
    expect(deleteObjectUseCase.execute).toHaveBeenCalled();
    expect(checkpoints.cleanup).toHaveBeenCalledWith(ORG_ID, SOURCE_ID);
  });

  it('skips processing when the queued source can no longer be claimed', async () => {
    const source = makeSource(SourceStatus.PROCESSING);
    sourceRepository.findById.mockResolvedValue(source);
    sourceRepository.refreshProcessingHeartbeat.mockResolvedValue(false);

    await process(makeJob());

    expect(retrieveFileContentUseCase.execute).not.toHaveBeenCalled();
    expect(
      sourceRepository.saveProcessingTextSourceContent,
    ).not.toHaveBeenCalled();
    expect(deleteObjectUseCase.execute).toHaveBeenCalled();
  });

  it('rethrows as JobRetryScheduledError when retries remain, so AppSignal ignores the attempt', async () => {
    const source = makeSource(SourceStatus.PROCESSING);
    sourceRepository.findById.mockResolvedValue(source);
    storedFiles.readToFile.mockRejectedValueOnce(
      new Error('MinIO object not found'),
    );

    await expect(process(makeJob())).rejects.toMatchObject({
      name: 'JobRetryScheduledError',
      message: 'MinIO object not found',
    });
    expect(helper.markFailed).not.toHaveBeenCalled();
  });

  it('rethrows the original error on the final attempt', async () => {
    const source = makeSource(SourceStatus.PROCESSING);
    sourceRepository.findById.mockResolvedValue(source);
    storedFiles.readToFile.mockRejectedValueOnce(
      new Error('MinIO object not found'),
    );

    await expect(
      process(makeJob({ attemptsMade: 2 } as never)),
    ).rejects.toMatchObject({
      name: 'Error',
      message: 'MinIO object not found',
    });
    expect(helper.markFailed).toHaveBeenCalled();
  });

  it('completes without throwing when the file itself is the problem', async () => {
    const source = makeSource(SourceStatus.PROCESSING);
    sourceRepository.findById.mockResolvedValue(source);
    retrieveFileContentUseCase.execute.mockRejectedValueOnce(
      new FileTooLargeError(),
    );

    // Completing rather than throwing is what keeps it out of AppSignal.
    await expect(process(makeJob())).resolves.toBeUndefined();
    expect(helper.markFailed).toHaveBeenCalled();
    expect(deleteObjectUseCase.execute).toHaveBeenCalled();
  });

  it('fails the source before OCR when the preflight rejects the file', async () => {
    const source = makeSource(SourceStatus.PROCESSING);
    sourceRepository.findById.mockResolvedValue(source);
    preflightCheckUseCase.execute.mockRejectedValueOnce(
      new TooManyPagesError({ fileName: 'doc.pdf', pageCount: 2, maxPages: 1 }),
    );

    await expect(process(makeJob())).resolves.toBeUndefined();

    expect(retrieveFileContentUseCase.execute).not.toHaveBeenCalled();
    expect(helper.markFailed).toHaveBeenCalledWith(
      SOURCE_ID,
      expect.any(TooManyPagesError),
    );
  });

  it('reads the original at the size and identity verified at completion', async () => {
    const source = makeSource(SourceStatus.PROCESSING);
    sourceRepository.findById.mockResolvedValue(source);
    sourceRepository.updateStatusConditionally.mockResolvedValue(true);

    await process(
      makeJob({
        data: makeJobData({
          retainFile: true,
          expectedSize: 1234,
          expectedETag: 'verified',
        }),
      } as never),
    );

    expect(storedFiles.readRetainedToFile).toHaveBeenCalledWith(
      MINIO_PATH,
      expect.stringContaining('ayunis-documents'),
      1234,
      'verified',
    );
    expect(storedFiles.readRetained).not.toHaveBeenCalled();
    expect(storedFiles.readToFile).not.toHaveBeenCalled();
  });

  it('hands a PDF to the page check and the retriever as a file on disk, never as bytes', async () => {
    const source = makeSource(SourceStatus.PROCESSING);
    sourceRepository.findById.mockResolvedValue(source);
    sourceRepository.updateStatusConditionally.mockResolvedValue(true);

    await process(makeJob());

    const localFile = expect.objectContaining({
      path: expect.stringContaining('ayunis-documents'),
      size: 1234,
      sha256: 'abc',
    }) as unknown;
    expect(storedFiles.read).not.toHaveBeenCalled();
    expect(preflightCheckUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({ localFile, fileData: Buffer.alloc(0) }),
    );
    expect(retrieveFileContentUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({ localFile, fileData: Buffer.alloc(0) }),
    );
  });

  it.each([
    ['a PDF read from disk', 'ratsbeschluss.pdf', 'application/pdf'],
    ['an email read whole', 'einladung.eml', 'message/rfc822'],
  ])(
    'OCRs %s with the priority its job was queued with',
    async (_kind, fileName, fileType) => {
      sourceRepository.findById.mockResolvedValue(makeSource());
      sourceRepository.updateStatusConditionally.mockResolvedValue(true);
      storedFiles.read.mockResolvedValueOnce(
        Buffer.from('From: a@b.de\r\n\r\nBitte Anhang beachten.'),
      );

      await process(
        makeJob({
          data: makeJobData({
            fileName,
            fileType,
            priority: OcrPriority.BACKGROUND,
          }),
        } as never),
      );

      expect(retrieveFileContentUseCase.execute).toHaveBeenCalledWith(
        expect.objectContaining({ ocrPriority: OcrPriority.BACKGROUND }),
      );
    },
  );

  it('stages an office document on disk like a PDF', async () => {
    const source = makeSource(SourceStatus.PROCESSING);
    sourceRepository.findById.mockResolvedValue(source);
    sourceRepository.updateStatusConditionally.mockResolvedValue(true);

    await process(
      makeJob({
        data: makeJobData({
          fileName: 'Beschlussvorlage.docx',
          fileType:
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        }),
      } as never),
    );

    expect(storedFiles.readToFile).toHaveBeenCalled();
    expect(storedFiles.read).not.toHaveBeenCalled();
    expect(retrieveFileContentUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        fileName: 'Beschlussvorlage.docx',
        localFile: expect.objectContaining({ size: 1234 }) as unknown,
      }),
    );
  });

  it('streams a recording to disk and transcribes it from that path', async () => {
    const source = makeSource(SourceStatus.PROCESSING);
    sourceRepository.findById.mockResolvedValue(source);
    sourceRepository.updateStatusConditionally.mockResolvedValue(true);

    await process(
      makeJob({
        data: makeJobData({
          retainFile: true,
          expectedSize: 1234,
          expectedETag: 'verified',
          fileName: 'sitzung.mp3',
          fileType: 'audio/mpeg',
        }),
      } as never),
    );

    expect(storedFiles.readRetainedToFile).toHaveBeenCalledWith(
      MINIO_PATH,
      expect.stringContaining('download-'),
      1234,
      'verified',
    );
    expect(storedFiles.readRetained).not.toHaveBeenCalled();
    expect(retrieveFileContentUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        localFile: expect.objectContaining({ size: 1234, sha256: 'abc' }),
        fileName: 'sitzung.mp3',
      }),
    );
  });

  it('keeps the speaker segments of a meeting recording with its text and indexes chunks that know their time range', async () => {
    const source = makeSource(SourceStatus.PROCESSING);
    sourceRepository.findById.mockResolvedValue(source);
    sourceRepository.updateStatusConditionally.mockResolvedValue(true);
    const segments = [
      { text: 'Wir beginnen.', start: 0.5, end: 2, speakerId: 'speaker_0' },
      { text: 'Einverstanden.', start: 2.5, end: 3, speakerId: 'speaker_1' },
    ];
    transcribeRecordingUseCase.execute.mockResolvedValue({
      text: 'formatted transcript',
      segments,
    });

    await process(
      makeJob({
        data: makeJobData({
          retainFile: true,
          expectedSize: 1234,
          expectedETag: 'verified',
          fileName: 'sitzung.mp3',
          fileType: 'audio/mpeg',
          keepTranscriptSegments: true,
        }),
      } as never),
    );

    expect(retrieveFileContentUseCase.execute).not.toHaveBeenCalled();
    expect(transcribeRecordingUseCase.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        recording: expect.objectContaining({ size: 1234, sha256: 'abc' }),
      }),
    );
    expect(
      sourceRepository.saveProcessingTextSourceContent,
    ).not.toHaveBeenCalled();
    const [, content, savedSegments] = transcriptContent.save.mock.calls[0];
    expect(content.text).toBe('formatted transcript');
    expect(savedSegments).toEqual(segments);
    const [, , indexedChunks] = helper.index.mock.calls[0];
    expect(indexedChunks).toHaveLength(1);
    expect(indexedChunks[0].content).toBe(
      '[00:00:00.500 - 00:00:02.000] Speaker 1: Wir beginnen.\n' +
        '[00:00:02.500 - 00:00:03.000] Speaker 2: Einverstanden.',
    );
    expect(indexedChunks[0].meta).toEqual({
      fileName: 'sitzung.mp3',
      start: 0.5,
      end: 3,
      speakers: ['speaker_0', 'speaker_1'],
    });
    expect(sourceRepository.updateStatusConditionally).toHaveBeenCalledWith(
      SOURCE_ID,
      SourceStatus.PROCESSING,
      SourceStatus.READY,
      { processingError: null },
    );
  });

  it('fails the source without OCR when the stored file no longer matches', async () => {
    const source = makeSource(SourceStatus.PROCESSING);
    sourceRepository.findById.mockResolvedValue(source);
    storedFiles.readRetainedToFile.mockRejectedValueOnce(
      new StoredFileMismatchError(MINIO_PATH),
    );

    await expect(
      process(
        makeJob({
          data: makeJobData({
            retainFile: true,
            expectedSize: 1234,
            expectedETag: 'verified',
          }),
        } as never),
      ),
    ).resolves.toBeUndefined();

    expect(retrieveFileContentUseCase.execute).not.toHaveBeenCalled();
    expect(helper.markFailed).toHaveBeenCalledWith(
      SOURCE_ID,
      expect.any(StoredFileMismatchError),
    );
  });

  it('keeps a directly uploaded original in storage after processing', async () => {
    const source = makeSource(SourceStatus.PROCESSING);
    sourceRepository.findById.mockResolvedValue(source);
    sourceRepository.updateStatusConditionally.mockResolvedValue(true);

    await process(
      makeJob({
        data: makeJobData({
          retainFile: true,
          expectedSize: 1234,
          expectedETag: 'verified',
        }),
      } as never),
    );

    expect(sourceRepository.updateStatusConditionally).toHaveBeenCalled();
    expect(deleteObjectUseCase.execute).not.toHaveBeenCalled();
  });

  it('keeps a directly uploaded original when processing fails for good', async () => {
    const source = makeSource(SourceStatus.PROCESSING);
    sourceRepository.findById.mockResolvedValue(source);
    retrieveFileContentUseCase.execute.mockRejectedValueOnce(
      new FileTooLargeError(),
    );

    await process(
      makeJob({
        data: makeJobData({
          retainFile: true,
          expectedSize: 1234,
          expectedETag: 'verified',
        }),
      } as never),
    );

    expect(helper.markFailed).toHaveBeenCalled();
    expect(deleteObjectUseCase.execute).not.toHaveBeenCalled();
  });

  it('should skip saving and clean up when source is deleted mid-processing', async () => {
    const source = makeSource(SourceStatus.PROCESSING);

    // First findById (loadSourceOrSkip) returns the source
    // Second findById (isSourceStillProcessing) returns null — deleted
    sourceRepository.findById
      .mockResolvedValueOnce(source)
      .mockResolvedValueOnce(null);

    await process(makeJob());

    // saveProcessingTextSourceContent should never be called — we aborted before writing
    expect(
      sourceRepository.saveProcessingTextSourceContent,
    ).not.toHaveBeenCalled();
    // updateStatusConditionally should never be called either
    expect(sourceRepository.updateStatusConditionally).not.toHaveBeenCalled();
    // MinIO file should be cleaned up
    expect(deleteObjectUseCase.execute).toHaveBeenCalled();
  });

  it('should skip marking ready when conditional update returns false', async () => {
    const source = makeSource(SourceStatus.PROCESSING);

    // Both findById calls return the source (still processing)
    sourceRepository.findById.mockResolvedValue(source);
    // But the conditional update fails — source was deleted between check and update
    sourceRepository.updateStatusConditionally.mockResolvedValue(false);

    await process(makeJob());

    // saveProcessingTextSourceContent should have been called (source was still processing at check time)
    expect(sourceRepository.saveProcessingTextSourceContent).toHaveBeenCalled();
    // Conditional update was attempted
    expect(sourceRepository.updateStatusConditionally).toHaveBeenCalledWith(
      SOURCE_ID,
      SourceStatus.PROCESSING,
      SourceStatus.READY,
      { processingError: null },
    );
    // Partial index should be cleaned up since update failed
    expect(helper.cleanupIndex).toHaveBeenCalledWith(SOURCE_ID);
  });

  it('should process normally when source exists throughout', async () => {
    const source = makeSource(SourceStatus.PROCESSING);

    sourceRepository.findById.mockResolvedValue(source);
    sourceRepository.updateStatusConditionally.mockResolvedValue(true);

    await process(makeJob());

    expect(sourceRepository.saveProcessingTextSourceContent).toHaveBeenCalled();
    expect(sourceRepository.updateStatusConditionally).toHaveBeenCalledWith(
      SOURCE_ID,
      SourceStatus.PROCESSING,
      SourceStatus.READY,
      { processingError: null },
    );
    // Chunks are indexed via the shared helper (delete-then-bulk-ingest)
    expect(helper.index).toHaveBeenCalledTimes(1);
    const [indexedSourceId, indexedOrgId, indexedChunks] =
      helper.index.mock.calls[0];
    expect(indexedSourceId).toBe(SOURCE_ID);
    expect(indexedOrgId).toBe(ORG_ID);
    expect(indexedChunks).toHaveLength(1);
    expect(indexedChunks[0].content).toBe('hello world');
  });

  it('hands pages on while they are read and gives the vectors embedded meanwhile to indexing', async () => {
    sourceRepository.findById.mockResolvedValue(
      makeSource(SourceStatus.PROCESSING),
    );
    sourceRepository.updateStatusConditionally.mockResolvedValue(true);

    await process(makeJob());

    expect(earlyEmbedding.start).toHaveBeenCalledWith(ORG_ID, undefined);
    const onPagesExtracted = checkpoints.create.mock.calls[0][3];
    onPagesExtracted(['Seite 1', 'Seite 2']);
    expect(early.appendPages).toHaveBeenCalledWith(['Seite 1', 'Seite 2']);
    expect(helper.index.mock.calls[0][3]).toMatchObject({
      precomputedEmbeddings: EMBEDDED_EARLY,
    });
  });

  it('waits for the embedding it started before a failed extraction fails the job', async () => {
    sourceRepository.findById.mockResolvedValue(
      makeSource(SourceStatus.PROCESSING),
    );
    retrieveFileContentUseCase.execute.mockRejectedValueOnce(
      new Error('provider timeout'),
    );
    let embeddingSettled = false;
    early.finish.mockImplementationOnce(async () => {
      await new Promise((resolve) => setImmediate(resolve));
      embeddingSettled = true;
      return EMBEDDED_EARLY;
    });
    helper.markFailed.mockImplementationOnce(() => {
      expect(embeddingSettled).toBe(true);
      return Promise.resolve();
    });

    await process(
      makeJob({ attemptsMade: 2, opts: { attempts: 3 } } as never),
    ).catch(() => undefined);

    expect(embeddingSettled).toBe(true);
    expect(helper.index).not.toHaveBeenCalled();
  });

  it('saves a long-running email even when stale cleanup runs during extraction', async () => {
    jest.useFakeTimers();
    const source = makeSource();
    let savedText: string | undefined;
    sourceRepository.findById.mockResolvedValue(source);
    sourceRepository.refreshProcessingHeartbeat.mockImplementation(async () => {
      if (source.status !== SourceStatus.PROCESSING) return false;
      source.processingStartedAt = new Date();
      return true;
    });
    sourceRepository.saveProcessingTextSourceContent.mockImplementation(
      async (_, content) => {
        savedText = content.text;
        return true;
      },
    );
    sourceRepository.updateStatusConditionally.mockImplementation(async () => {
      source.status = SourceStatus.READY;
      return true;
    });
    retrieveFileContentUseCase.execute.mockImplementationOnce(
      () =>
        new Promise((resolve) =>
          setTimeout(
            () =>
              resolve({
                pages: [
                  { text: 'Email body and extracted attachment content' },
                ],
              }),
            16 * 60 * 1000,
          ),
        ),
    );
    const cleanup = new StaleProcessingCleanupTask(
      {
        findStaleProcessingSourceIds: async (cutoff: Date) =>
          source.status === SourceStatus.PROCESSING &&
          source.processingStartedAt! < cutoff
            ? [SOURCE_ID]
            : [],
      } as never,
      {
        execute: async () => {
          source.status = SourceStatus.FAILED;
        },
      } as never,
    );
    const cleanupTimer = setTimeout(
      () => {
        void cleanup.handleCleanup();
      },
      15.5 * 60 * 1000,
    );
    try {
      const processing = process(
        makeJob({
          data: makeJobData({
            fileName: 'meeting.eml',
            fileType: 'message/rfc822',
          }),
        }),
      );
      await jest.advanceTimersByTimeAsync(16 * 60 * 1000);
      await processing;
      expect(source.status).toBe(SourceStatus.READY);
      expect(savedText).toBe('Email body and extracted attachment content');
      expect(jest.getTimerCount()).toBe(0);
    } finally {
      clearTimeout(cleanupTimer);
      jest.useRealTimers();
    }
  });

  it('saves the fresh source state rather than the pre-extraction snapshot', async () => {
    const initial = makeSource();
    const fresh = makeSource();
    fresh.processingStartedAt = new Date(
      initial.processingStartedAt!.getTime() + 16 * 60 * 1000,
    );
    sourceRepository.findById
      .mockResolvedValueOnce(initial)
      .mockResolvedValueOnce(fresh);
    sourceRepository.updateStatusConditionally.mockResolvedValue(true);

    await process(makeJob());

    const [saved] =
      sourceRepository.saveProcessingTextSourceContent.mock.calls[0];
    expect((saved as FileSource).processingStartedAt).toEqual(
      fresh.processingStartedAt,
    );
  });

  it.each([SourceStatus.FAILED, SourceStatus.READY])(
    'preserves a source changed to %s during extraction',
    async (status) => {
      sourceRepository.findById
        .mockResolvedValueOnce(makeSource())
        .mockResolvedValueOnce(makeSource(status));
      await process(makeJob());
      expect(
        sourceRepository.saveProcessingTextSourceContent,
      ).not.toHaveBeenCalled();
      expect(sourceRepository.updateStatusConditionally).not.toHaveBeenCalled();
      expect(deleteObjectUseCase.execute).toHaveBeenCalled();
      expect(checkpoints.cleanup).toHaveBeenCalledWith(ORG_ID, SOURCE_ID);
    },
  );

  it('flattens a workbook to text and never calls the file retriever', async () => {
    sourceRepository.findById.mockResolvedValue(
      makeSource(SourceStatus.PROCESSING),
    );
    sourceRepository.updateStatusConditionally.mockResolvedValue(true);
    spreadsheetParser.parseWorkbook.mockResolvedValue([
      { sheetName: 'Fees', headers: ['Permit', 'Cost'], rows: [['Use', '50']] },
      { sheetName: 'Rooms', headers: ['Room'], rows: [['A1']] },
    ]);

    await process(
      makeJob({
        data: makeJobData({
          fileName: 'fees.xlsx',
          fileType:
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        }),
      }),
    );

    expect(retrieveFileContentUseCase.execute).not.toHaveBeenCalled();
    expect(splitTextUseCase.execute.mock.calls[0][0].text).toBe(
      '## Fees\nPermit: Use | Cost: 50\n\n## Rooms\nRoom: A1',
    );
  });

  it('flattens CSV without a sheet title', async () => {
    sourceRepository.findById.mockResolvedValue(
      makeSource(SourceStatus.PROCESSING),
    );
    sourceRepository.updateStatusConditionally.mockResolvedValue(true);
    spreadsheetParser.parseCsv.mockResolvedValue({
      headers: ['Permit', 'Cost'],
      rows: [['Use', '50']],
    });

    await process(
      makeJob({
        data: makeJobData({ fileName: 'fees.csv', fileType: 'text/csv' }),
      }),
    );

    expect(splitTextUseCase.execute.mock.calls[0][0].text).toBe(
      'Permit: Use | Cost: 50',
    );
  });

  it('drops NUL characters from table text, which Postgres cannot store', async () => {
    sourceRepository.findById.mockResolvedValue(
      makeSource(SourceStatus.PROCESSING),
    );
    sourceRepository.updateStatusConditionally.mockResolvedValue(true);
    spreadsheetParser.parseCsv.mockResolvedValue({
      headers: ['Permit', 'Cost'],
      rows: [['Use\u0000', '50']],
    });

    await process(
      makeJob({
        data: makeJobData({ fileName: 'fees.csv', fileType: 'text/csv' }),
      }),
    );

    expect(splitTextUseCase.execute.mock.calls[0][0].text).toBe(
      'Permit: Use | Cost: 50',
    );
    expect(
      sourceRepository.saveProcessingTextSourceContent.mock.calls[0][1].text,
    ).toBe('Permit: Use | Cost: 50');
  });

  describe('billing the embedding of an upload', () => {
    const meter = {
      admit: jest.fn(),
      count: jest.fn(),
      record: jest.fn().mockResolvedValue(undefined),
      recordRemaining: jest.fn().mockResolvedValue(undefined),
    };

    beforeEach(() => {
      embeddingBilling.start.mockReturnValue(meter);
      sourceRepository.findById.mockResolvedValue(
        makeSource(SourceStatus.PROCESSING),
      );
      sourceRepository.updateStatusConditionally.mockResolvedValue(true);
    });

    it('bills the attempt to the uploader as document processing and records it before the source turns READY', async () => {
      await process(makeJob());

      expect(embeddingBilling.start).toHaveBeenCalledWith({
        organizationId: ORG_ID,
        attribution: expect.objectContaining({ userId: USER_ID }),
        category: UsageCategory.DOCUMENT_PROCESSING,
      });
      expect(earlyEmbedding.start).toHaveBeenCalledWith(ORG_ID, meter);
      expect(helper.index.mock.calls[0][3]).toMatchObject({ meter });
      expect(meter.record.mock.invocationCallOrder[0]).toBeLessThan(
        sourceRepository.updateStatusConditionally.mock.invocationCallOrder[0],
      );
    });

    it('does not turn the source READY when its embedding usage cannot be recorded', async () => {
      meter.record.mockRejectedValueOnce(new Error('usage table unavailable'));

      await expect(process(makeJob())).rejects.toThrow(
        'usage table unavailable',
      );

      expect(sourceRepository.updateStatusConditionally).not.toHaveBeenCalled();
    });

    it('records the embedding calls of an attempt that fails after embedding', async () => {
      helper.index.mockRejectedValueOnce(new Error('index write failed'));

      await expect(process(makeJob())).rejects.toThrow('index write failed');

      expect(meter.recordRemaining).toHaveBeenCalledTimes(1);
    });

    it("bills a recording upload's embedding as recordings", async () => {
      transcribeRecordingUseCase.execute.mockResolvedValue({
        text: 'Guten Morgen',
        segments: [
          { text: 'Guten Morgen', start: 0, end: 1, speakerId: 'speaker_0' },
        ],
      });

      await process(
        makeJob({
          data: makeJobData({
            fileName: 'sitzung.mp3',
            fileType: 'audio/mpeg',
            keepTranscriptSegments: true,
          }),
        }),
      );

      expect(embeddingBilling.start).toHaveBeenCalledWith(
        expect.objectContaining({ category: UsageCategory.RECORDINGS }),
      );
    });
  });
});
