import type { Job } from 'bullmq';
import type { UUID } from 'crypto';
import { JobRetryScheduledError } from 'src/common/queue/bullmq-job.helpers';
import type { SourceReindexJobData } from 'src/domain/sources/application/ports/source-reindex-processing.port';
import { SourceReindexConsumer } from './source-reindex.consumer';

const SOURCE_ID = '11111111-1111-1111-1111-111111111111' as UUID;
const ORG_ID = '22222222-2222-2222-2222-222222222222' as UUID;

describe('SourceReindexConsumer', () => {
  const admitOrgProcessing = { execute: jest.fn() };
  const reindexSource = { execute: jest.fn() };
  const consumer = new SourceReindexConsumer(
    { run: (fn: () => Promise<void>) => fn(), set: jest.fn() } as never,
    admitOrgProcessing as never,
    reindexSource as never,
  );
  const job = {
    id: SOURCE_ID,
    data: { sourceId: SOURCE_ID, orgId: ORG_ID },
    attemptsMade: 0,
    opts: { attempts: 3 },
  } as unknown as Job<SourceReindexJobData>;

  beforeEach(() => {
    jest.clearAllMocks();
    admitOrgProcessing.execute.mockResolvedValue(true);
    reindexSource.execute.mockResolvedValue({ failure: null });
  });

  it('fails the job with the failure re-indexing hands back, so BullMQ retries it', async () => {
    const failure = new JobRetryScheduledError(new Error('embeddings 503'));
    reindexSource.execute.mockResolvedValue({ failure });

    await expect(consumer.process(job)).rejects.toBe(failure);
  });
});
