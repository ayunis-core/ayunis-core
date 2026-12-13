import type { Job, JobsOptions } from 'bullmq';
import {
  classifyJobFailure,
  JobRetryScheduledError,
  STANDARD_JOB_OPTIONS,
  STANDARD_RETRY_DELAY_MS,
  type JobFailureOutcome,
  type JobFailurePolicy,
} from 'src/common/queue/bullmq-job.helpers';
import {
  DocumentConversionTimeoutError,
  DocumentConverterBusyError,
} from 'src/domain/retrievers/file-retrievers/application/file-retriever.errors';
import { isCreditExhaustion } from 'src/iam/quotas/application/quotas.errors';

const CONVERTER_BUSY_RETRY_DELAY_MS = 60_000;
const CONVERSION_TIMEOUT_RETRY_DELAY_MS = 30_000;

/**
 * BullMQ consults a worker's backoffStrategy only for a backoff type that is
 * not built in, so document jobs carry their own type and
 * {@link documentRetryDelayMs} reproduces the standard spacing for them.
 */
export const DOCUMENT_JOB_OPTIONS: JobsOptions = {
  ...STANDARD_JOB_OPTIONS,
  backoff: { type: 'document-processing' },
};

/**
 * Every converter replica was occupied, which lasts as long as the documents
 * ahead take: up to the converter's time limit each. The standard 5 s and
 * 10 s would spend both retries inside that same busy period (AYC-1741).
 */
export function documentRetryDelayMs(
  attemptsMade: number,
  error?: Error,
): number {
  const cause = error instanceof JobRetryScheduledError ? error.cause : error;
  if (cause instanceof DocumentConversionTimeoutError) {
    return CONVERSION_TIMEOUT_RETRY_DELAY_MS;
  }
  const firstDelayMs =
    cause instanceof DocumentConverterBusyError
      ? CONVERTER_BUSY_RETRY_DELAY_MS
      : STANDARD_RETRY_DELAY_MS;
  return firstDelayMs * 2 ** (attemptsMade - 1);
}

/**
 * A conversion can also run out of time because the converter was loaded or
 * slow to start, which the queue cannot see, so one timeout is not yet held
 * against the document. BullMQ carries the previous attempt's message in
 * failedReason; a second timeout in a row settles the document (AYC-1741).
 */
function isFirstConversionTimeout(job: Job, error: unknown): boolean {
  return (
    error instanceof DocumentConversionTimeoutError &&
    job.failedReason !== error.message
  );
}

const SOURCE_JOB_FAILURE_POLICY: JobFailurePolicy = {
  isPermanent: isCreditExhaustion,
  retriesExpected: isFirstConversionTimeout,
};

/** For every queue that processes sources; only documents time out converting. */
export function classifySourceJobFailure(
  job: Job,
  error: unknown,
): JobFailureOutcome {
  return classifyJobFailure(job, error, SOURCE_JOB_FAILURE_POLICY);
}
