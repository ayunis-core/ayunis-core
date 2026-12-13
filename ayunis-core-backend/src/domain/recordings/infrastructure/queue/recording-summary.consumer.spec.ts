import { AsyncLocalStorage } from 'async_hooks';
import type { Job, Worker } from 'bullmq';
import type { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import type { MyClsStore } from 'src/common/context/services/context.service';
import { ContextService } from 'src/common/context/services/context.service';
import { ProviderServerError } from 'src/common/errors/provider.errors';
import type { RecordingSummaryJobData } from 'src/domain/recordings/application/ports/recording-summary-queue.port';
import type { FailRecordingSummaryCommand } from 'src/domain/recordings/application/use-cases/fail-recording-summary/fail-recording-summary.command';
import type { FailRecordingSummaryUseCase } from 'src/domain/recordings/application/use-cases/fail-recording-summary/fail-recording-summary.use-case';
import type { GenerateRecordingSummaryUseCase } from 'src/domain/recordings/application/use-cases/generate-recording-summary/generate-recording-summary.use-case';
import { RecordingSummaryGenerationFailedError } from 'src/domain/recordings/application/recordings.errors';
import { JobRetryScheduledError } from 'src/domain/sources/infrastructure/queue/bullmq-job.helpers';
import { CreditBudgetExceededError } from 'src/iam/subscriptions/application/subscription.errors';
import { FeatureFlag } from 'src/config/features.config';
import type { ServerAllowsFeatureUseCase } from 'src/iam/feature-flags/application/use-cases/server-allows-feature/server-allows-feature.use-case';
import type { SettableFeatureFlag } from 'src/iam/feature-flags/domain/settable-feature-flag';
import { RecordingSummaryConsumer } from './recording-summary.consumer';

jest.mock('src/domain/sources/infrastructure/queue/job-telemetry', () => ({
  observeJob: (_job: unknown, run: () => Promise<unknown>) => run(),
  recordJobFailure: jest.fn(),
  isFinalAttempt: (job: Job) =>
    job.attemptsMade + 1 >= (job.opts.attempts ?? 1),
}));

describe(RecordingSummaryConsumer.name, () => {
  const data: RecordingSummaryJobData = {
    recordingId: randomUUID(),
    runId: randomUUID(),
    orgId: randomUUID(),
    userId: randomUUID(),
  };

  function job(attemptsMade: number): Job<RecordingSummaryJobData> {
    return {
      id: data.runId,
      data,
      attemptsMade,
      opts: { attempts: 3 },
    } as Job<RecordingSummaryJobData>;
  }

  function consumer(options: { error?: Error; serverAllows?: boolean }) {
    const failed: FailRecordingSummaryCommand[] = [];
    const instance = new RecordingSummaryConsumer(
      new ContextService(new AsyncLocalStorage<MyClsStore>()),
      {
        execute: () =>
          options.error ? Promise.reject(options.error) : Promise.resolve(),
      } as unknown as GenerateRecordingSummaryUseCase,
      {
        execute: (command: FailRecordingSummaryCommand) => {
          failed.push(command);
          return Promise.resolve();
        },
      } as unknown as FailRecordingSummaryUseCase,
      {
        get: (key: string, fallback?: unknown) =>
          key === 'recordings.summaryConcurrency' ? 3 : fallback,
      } as unknown as ConfigService,
      {
        execute: (flag: SettableFeatureFlag) =>
          flag === FeatureFlag.Recordings
            ? (options.serverAllows ?? true)
            : true,
      } as unknown as ServerAllowsFeatureUseCase,
    );
    const worker = {
      concurrency: 1,
      run: jest.fn().mockResolvedValue(undefined),
    };
    (instance as unknown as { _worker: Partial<Worker> })._worker = worker;
    return { instance, worker, failed };
  }

  it('takes no summary jobs while server config switches recordings off', () => {
    const { instance, worker } = consumer({ serverAllows: false });

    instance.onApplicationBootstrap();

    expect(worker.run).not.toHaveBeenCalled();
  });

  it('takes summary jobs while server config leaves recordings to the orgs, so an org with recordings switched on gets its summaries', () => {
    const { instance, worker } = consumer({ serverAllows: true });

    instance.onApplicationBootstrap();

    expect(worker.run).toHaveBeenCalled();
    expect(worker.concurrency).toBe(3);
  });

  it('fails a run at once, without retrying, when the budget of the org is used up', async () => {
    const error = new CreditBudgetExceededError();
    const { instance, failed } = consumer({ error });

    await expect(instance.process(job(0))).resolves.toBeUndefined();

    expect(failed).toEqual([
      expect.objectContaining({
        recordingId: data.recordingId,
        runId: data.runId,
        error,
      }),
    ]);
  });

  it('fails a run at once when the billed model call returned no summary, so a retry does not bill it again', async () => {
    const error = new RecordingSummaryGenerationFailedError('empty response');
    const { instance, failed } = consumer({ error });

    await expect(instance.process(job(0))).resolves.toBeUndefined();

    expect(failed).toEqual([expect.objectContaining({ error })]);
  });

  it('retries a provider outage and fails the run only after its last attempt', async () => {
    const error = new ProviderServerError({
      provider: 'mistral',
      modelId: 'mistral-large-latest',
    });
    const { instance, failed } = consumer({ error });

    await expect(instance.process(job(0))).rejects.toBeInstanceOf(
      JobRetryScheduledError,
    );
    expect(failed).toEqual([]);

    await expect(instance.process(job(2))).rejects.toBe(error);
    expect(failed).toEqual([expect.objectContaining({ error })]);
  });
});
