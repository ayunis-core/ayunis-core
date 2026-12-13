import type { Job } from 'bullmq';
import { JobRetryScheduledError } from 'src/common/queue/bullmq-job.helpers';
import {
  DocumentConversionTimeoutError,
  DocumentConversionUnavailableError,
  DocumentConverterBusyError,
} from 'src/domain/retrievers/file-retrievers/application/file-retriever.errors';
import {
  TeamCreditLimitExceededError,
  UserCreditLimitExceededError,
} from 'src/iam/credit-limits/application/credit-limits.errors';
import {
  CreditBudgetExceededError,
  NoActiveSubscriptionError,
} from 'src/iam/subscriptions/application/subscription.errors';
import { TrialCreditsExhaustedError } from 'src/iam/trials/application/trial.errors';
import {
  classifySourceJobFailure,
  documentRetryDelayMs,
} from './document-job-retry.model';

jest.mock('@appsignal/nodejs', () => ({
  Appsignal: {
    client: { metrics: jest.fn(() => ({ incrementCounter: jest.fn() })) },
  },
}));

function jobWith(
  attemptsMade: number,
  attempts?: number,
  failedReason?: string,
): Job {
  return { attemptsMade, opts: { attempts }, failedReason } as Job;
}

describe('documentRetryDelayMs', () => {
  // Every replica was occupied; retrying within seconds lands in the same
  // busy period and spends the remaining attempts on it (AYC-1741).
  it('spaces retries of a busy converter over minutes', () => {
    const busy = new JobRetryScheduledError(
      new DocumentConverterBusyError('report.docx'),
    );

    expect(documentRetryDelayMs(1, busy)).toBe(60_000);
    expect(documentRetryDelayMs(2, busy)).toBe(120_000);
  });

  it('retries a conversion timeout after half a minute', () => {
    const timeout = new JobRetryScheduledError(
      new DocumentConversionTimeoutError('report.docx'),
    );

    expect(documentRetryDelayMs(1, timeout)).toBe(30_000);
    expect(documentRetryDelayMs(2, timeout)).toBe(30_000);
  });

  it('keeps the standard spacing for every other failure', () => {
    const transient = new JobRetryScheduledError(new Error('socket hang up'));

    expect(documentRetryDelayMs(1, transient)).toBe(5_000);
    expect(documentRetryDelayMs(2, transient)).toBe(10_000);
    expect(documentRetryDelayMs(1)).toBe(5_000);
  });

  // A 503 that is neither the time limit nor a full queue (a proxy while the
  // converter restarts) says nothing about minutes of load.
  it('keeps the standard spacing for a converter outage that is not a full queue', () => {
    const outage = new JobRetryScheduledError(
      new DocumentConversionUnavailableError('report.docx'),
    );

    expect(documentRetryDelayMs(1, outage)).toBe(5_000);
    expect(documentRetryDelayMs(2, outage)).toBe(10_000);
  });
});

describe('classifySourceJobFailure', () => {
  it.each([
    new CreditBudgetExceededError(),
    new UserCreditLimitExceededError(),
    new TeamCreditLimitExceededError(),
    new TrialCreditsExhaustedError(),
    new NoActiveSubscriptionError(),
  ])(
    'settles an exhausted budget or credit limit (%p) at once instead of retrying it like other 429s',
    (error) => {
      expect(classifySourceJobFailure(jobWith(0, 3), error)).toEqual({
        final: true,
        rethrow: null,
      });
    },
  );

  // The queue cannot see whether the converter was loaded, so one timeout is
  // not yet proof against the document; two in a row are (AYC-1741).
  describe('conversion timeouts', () => {
    const timeout = new DocumentConversionTimeoutError('report.docx');

    it('retries the first timeout', () => {
      const { final, rethrow } = classifySourceJobFailure(
        jobWith(0, 3),
        timeout,
      );

      expect(final).toBe(false);
      expect(rethrow).toBeInstanceOf(JobRetryScheduledError);
    });

    it('settles the document when the retry times out too', () => {
      expect(
        classifySourceJobFailure(jobWith(1, 3, timeout.message), timeout),
      ).toEqual({ final: true, rethrow: null });
    });

    it('retries a first timeout that follows a busy converter', () => {
      const busy = new DocumentConverterBusyError('report.docx');

      const { final, rethrow } = classifySourceJobFailure(
        jobWith(1, 3, busy.message),
        timeout,
      );

      expect(final).toBe(false);
      expect(rethrow).toBeInstanceOf(JobRetryScheduledError);
    });

    it('settles a timeout on the last attempt', () => {
      const busy = new DocumentConverterBusyError('report.docx');

      expect(
        classifySourceJobFailure(jobWith(2, 3, busy.message), timeout),
      ).toEqual({
        final: true,
        rethrow: null,
      });
    });
  });
});
