import { RecordingSummaryFailure as Failure } from '@ayunis/api-client/schemas';

type RecordingSummaryFailureReason =
  | 'noModel'
  | 'creditBudget'
  | 'creditLimit'
  | 'trialCreditsExhausted'
  | 'noActiveSubscription'
  | 'tooLong'
  | 'empty'
  | 'unavailable'
  | 'failed';

const REASONS: Record<Failure, RecordingSummaryFailureReason> = {
  [Failure.NO_SUMMARY_MODEL]: 'noModel',
  [Failure.CREDIT_BUDGET_EXCEEDED]: 'creditBudget',
  [Failure.CREDIT_LIMIT_EXCEEDED]: 'creditLimit',
  [Failure.TRIAL_CREDITS_EXHAUSTED]: 'trialCreditsExhausted',
  [Failure.NO_ACTIVE_SUBSCRIPTION]: 'noActiveSubscription',
  [Failure.TRANSCRIPT_TOO_LONG]: 'tooLong',
  [Failure.TRANSCRIPT_EMPTY]: 'empty',
  [Failure.PROVIDER_ERROR]: 'unavailable',
  [Failure.SUMMARY_FAILED]: 'failed',
};

/** Translation-key suffix under `detail.summary.failure` in `recordings`. */
export function getRecordingSummaryFailureReason(
  code?: Failure,
): RecordingSummaryFailureReason {
  return code && Object.hasOwn(REASONS, code) ? REASONS[code] : 'failed';
}
