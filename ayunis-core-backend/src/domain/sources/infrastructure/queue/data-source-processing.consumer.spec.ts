import { randomUUID } from 'crypto';
import type { Job } from 'bullmq';
import { JobRetryScheduledError } from 'src/common/queue/bullmq-job.helpers';
import type { DataSourceProcessingJobData } from 'src/domain/sources/application/ports/data-source-processing.port';
import { DataSourceProcessingConsumer } from './data-source-processing.consumer';

function makeJob(): Job<DataSourceProcessingJobData> {
  const orgId = randomUUID();
  return {
    id: 'job-1',
    attemptsMade: 0,
    opts: { attempts: 3 },
    data: {
      uploadId: randomUUID(),
      orgId,
      userId: randomUUID(),
      minioPath: `${orgId}/processing/x/haushalt.xlsx`,
      fileName: 'haushalt.xlsx',
      kind: 'spreadsheet',
      targets: [],
    },
  } as unknown as Job<DataSourceProcessingJobData>;
}

describe('DataSourceProcessingConsumer', () => {
  const admitOrgProcessing = { execute: jest.fn() };
  const processDataSource = { execute: jest.fn() };
  const consumer = new DataSourceProcessingConsumer(
    { run: (fn: () => Promise<void>) => fn(), set: jest.fn() } as never,
    admitOrgProcessing as never,
    processDataSource as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    admitOrgProcessing.execute.mockResolvedValue(true);
    processDataSource.execute.mockResolvedValue({ failure: null });
  });

  it('skips work when deletion wins before processing admission', async () => {
    admitOrgProcessing.execute.mockResolvedValue(false);

    await consumer.process(makeJob());

    expect(processDataSource.execute).not.toHaveBeenCalled();
  });

  it('fails the job with the failure processing hands back, so BullMQ retries it', async () => {
    const failure = new JobRetryScheduledError(new Error('minio timeout'));
    processDataSource.execute.mockResolvedValue({ failure });

    await expect(consumer.process(makeJob())).rejects.toBe(failure);
  });
});
