import type { Job } from 'bullmq';
import type { UUID } from 'crypto';
import { JobRetryScheduledError } from 'src/common/queue/bullmq-job.helpers';
import type { DocumentProcessingJobData } from 'src/domain/sources/application/ports/document-processing.port';
import type { ProcessDocumentCommand } from 'src/domain/sources/application/use-cases/process-document/process-document.command';
import { Attribution } from 'src/domain/usage/domain/value-objects/attribution';
import { DocumentProcessingConsumer } from './document-processing.consumer';

const SOURCE_ID = '00000000-0000-0000-0000-000000000001' as UUID;
const ORG_ID = '00000000-0000-0000-0000-000000000010' as UUID;
const USER_ID = '00000000-0000-0000-0000-000000000020' as UUID;

function makeJob(): Job<DocumentProcessingJobData> {
  return {
    id: 'job-1',
    attemptsMade: 0,
    opts: { attempts: 3 },
    data: {
      sourceId: SOURCE_ID,
      orgId: ORG_ID,
      userId: USER_ID,
      minioPath: `${ORG_ID}/processing/${SOURCE_ID}/doc.pdf`,
      fileName: 'doc.pdf',
      fileType: 'application/pdf',
    },
  } as unknown as Job<DocumentProcessingJobData>;
}

describe('DocumentProcessingConsumer', () => {
  const admitOrgProcessing = { execute: jest.fn() };
  const processDocument = {
    execute: jest.fn<
      Promise<{ failure: Error | null }>,
      [ProcessDocumentCommand]
    >(),
  };
  const consumer = new DocumentProcessingConsumer(
    { run: (fn: () => Promise<void>) => fn(), set: jest.fn() } as never,
    admitOrgProcessing as never,
    processDocument as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    admitOrgProcessing.execute.mockResolvedValue(true);
    processDocument.execute.mockResolvedValue({ failure: null });
  });

  it('runs four document jobs at once per instance', () => {
    expect(
      Reflect.getMetadata('bullmq:worker_metadata', DocumentProcessingConsumer),
    ).toMatchObject({ concurrency: 4 });
  });

  it('skips work when deletion wins before processing admission', async () => {
    admitOrgProcessing.execute.mockResolvedValue(false);

    await consumer.process(makeJob());

    expect(processDocument.execute).not.toHaveBeenCalled();
  });

  it('bills the paid calls of an upload to the uploader', async () => {
    await consumer.process(makeJob());

    expect(processDocument.execute.mock.calls[0][0].attribution).toEqual(
      Attribution.user(USER_ID),
    );
  });

  it('fails the job with the failure processing hands back, so BullMQ retries it', async () => {
    const failure = new JobRetryScheduledError(new Error('converter busy'));
    processDocument.execute.mockResolvedValue({ failure });

    await expect(consumer.process(makeJob())).rejects.toBe(failure);
  });
});
