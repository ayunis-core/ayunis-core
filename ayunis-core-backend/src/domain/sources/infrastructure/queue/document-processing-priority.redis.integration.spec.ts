jest.mock('@nestjs-cls/transactional', () => ({
  Transactional:
    () => (_target: object, _key: string, descriptor: PropertyDescriptor) =>
      descriptor,
}));
import { randomUUID, type UUID } from 'crypto';
import { Queue, Worker, type Job } from 'bullmq';
import type { DocumentProcessingJobData } from 'src/domain/sources/application/ports/document-processing.port';
import { OcrPriority } from 'src/domain/retrievers/file-retrievers/domain/value-objects/ocr-priority.enum';
import type { ProcessDocumentCommand } from 'src/domain/sources/application/use-cases/process-document/process-document.command';
import { DocumentProcessingConsumer } from './document-processing.consumer';
import { DocumentProcessingProducer } from './document-processing.producer';
import { DOCUMENT_PROCESSING_QUEUE } from './document-processing.constants';

const redisPort = process.env.QUEUE_TELEMETRY_REDIS_PORT;
const describeRedis = redisPort ? describe : describe.skip;

const ORG_ID = '00000000-0000-0000-0000-000000000010' as UUID;
const USER_ID = '00000000-0000-0000-0000-000000000020' as UUID;

function upload(
  fileName: string,
  priority: OcrPriority,
): DocumentProcessingJobData {
  return {
    sourceId: randomUUID(),
    orgId: ORG_ID,
    userId: USER_ID,
    minioPath: `${ORG_ID}/processing/${fileName}`,
    fileName,
    fileType: 'application/pdf',
    priority,
  };
}

async function waitFor(check: () => boolean | Promise<boolean>): Promise<void> {
  const deadline = Date.now() + 10_000;
  while (!(await check())) {
    if (Date.now() > deadline) throw new Error('Timed out waiting');
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

// The order is BullMQ's, so it is checked against a real queue with the job
// options the producer enqueues.
describeRedis('document processing order against real Redis', () => {
  const connection = {
    host: '127.0.0.1',
    port: Number(redisPort),
    password: process.env.QUEUE_TELEMETRY_REDIS_PASSWORD,
    maxRetriesPerRequest: null,
  };
  const prefix = `document-priority-test-${randomUUID()}`;
  let queue: Queue<DocumentProcessingJobData>;
  let worker: Worker<DocumentProcessingJobData> | undefined;

  beforeEach(() => {
    queue = new Queue(DOCUMENT_PROCESSING_QUEUE, { connection, prefix });
  });

  afterEach(async () => {
    await worker?.close();
    await queue.obliterate({ force: true });
    await queue.close();
  });

  it('picks a chat upload before the knowledge-base and skill uploads queued ahead of it', async () => {
    const producer = new DocumentProcessingProducer(
      { execute: () => Promise.resolve() } as never,
      queue,
    );
    const queued = [
      upload('haushaltsplan-2026.pdf', OcrPriority.BACKGROUND),
      upload('hundesteuersatzung.pdf', OcrPriority.BACKGROUND),
      upload('skill-vorlage.pdf', OcrPriority.BACKGROUND),
      upload('chat-antrag.pdf', OcrPriority.INTERACTIVE),
    ];
    for (const data of queued) await producer.enqueue(data);

    const picked: string[] = [];
    await new Promise<void>((resolve) => {
      worker = new Worker<DocumentProcessingJobData>(
        DOCUMENT_PROCESSING_QUEUE,
        (job: Job<DocumentProcessingJobData>) => {
          picked.push(job.data.fileName);
          if (picked.length === queued.length) resolve();
          return Promise.resolve();
        },
        { connection, prefix, concurrency: 1 },
      );
    });

    expect(picked).toEqual([
      'chat-antrag.pdf',
      'haushaltsplan-2026.pdf',
      'hundesteuersatzung.pdf',
      'skill-vorlage.pdf',
    ]);
  }, 30_000);

  it('starts a chat upload while background uploads could hold every worker slot, without failing or reordering them', async () => {
    const env = process.env.INGESTION_DOCUMENT_CONCURRENCY;
    process.env.INGESTION_DOCUMENT_CONCURRENCY = '2';
    const started: string[] = [];
    let release!: () => void;
    const backgroundGate = new Promise<void>((resolve) => (release = resolve));
    const consumer = new DocumentProcessingConsumer(
      { run: <T>(work: () => T) => work(), set: () => undefined } as never,
      { execute: () => Promise.resolve(true) } as never,
      {
        execute: async ({ document }: ProcessDocumentCommand) => {
          started.push(document.fileName);
          if (document.priority === OcrPriority.BACKGROUND)
            await backgroundGate;
          return { failure: null };
        },
      } as never,
    );
    process.env.INGESTION_DOCUMENT_CONCURRENCY = env;
    const producer = new DocumentProcessingProducer(
      { execute: () => Promise.resolve() } as never,
      queue,
    );
    const background = [
      upload('haushaltsplan-2026.pdf', OcrPriority.BACKGROUND),
      upload('hundesteuersatzung.pdf', OcrPriority.BACKGROUND),
      upload('skill-vorlage.pdf', OcrPriority.BACKGROUND),
    ];
    for (const data of background) await producer.enqueue(data);
    worker = new Worker<DocumentProcessingJobData>(
      DOCUMENT_PROCESSING_QUEUE,
      (job, token) => consumer.process(job, token),
      { connection, prefix, concurrency: 2 },
    );
    await waitFor(() => started.length === 1);
    // Long enough for the other slot to take and give back a background job.
    await new Promise((resolve) => setTimeout(resolve, 3_000));

    await producer.enqueue(upload('chat-antrag.pdf', OcrPriority.INTERACTIVE));
    await waitFor(() => started.includes('chat-antrag.pdf'));

    expect(started).toEqual(['haushaltsplan-2026.pdf', 'chat-antrag.pdf']);
    const waiting = await Promise.all(
      background.slice(1).map((data) => queue.getJob(data.sourceId)),
    );
    expect(waiting.map((job) => job?.attemptsMade)).toEqual([0, 0]);
    expect(await queue.getFailedCount()).toBe(0);
    // Given back straight to the waiting jobs, never delayed, so the queue's
    // waiting count and age still include them.
    expect(await queue.getDelayedCount()).toBe(0);

    release();
    await waitFor(async () => (await queue.getCompletedCount()) === 4);
    expect(started).toEqual([
      'haushaltsplan-2026.pdf',
      'chat-antrag.pdf',
      'hundesteuersatzung.pdf',
      'skill-vorlage.pdf',
    ]);
  }, 60_000);
});
