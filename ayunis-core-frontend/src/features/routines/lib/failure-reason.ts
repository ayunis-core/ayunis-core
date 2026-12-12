const CREDIT_REASONS = new Set([
  'CREDIT_BUDGET_EXCEEDED',
  'USER_CREDIT_LIMIT_EXCEEDED',
  'TEAM_CREDIT_LIMIT_EXCEEDED',
  'QUOTA_EXCEEDED',
]);

const MODEL_REASONS = new Set([
  'UNAUTHORIZED_ACCESS',
  'MODEL_NOT_FOUND',
  'RUN_NO_MODEL_FOUND',
  'MODEL_MODE_UNAVAILABLE',
]);

const KNOWN_REASONS: Readonly<Record<string, string>> = {
  finish_routine_not_called: 'finishNotCalled',
  timeout: 'timeout',
  interrupted: 'interrupted',
  ACADEMY_CERTIFICATE_REQUIRED: 'academyCertificate',
  ROUTINE_SUBSCRIPTION_REQUIRED: 'subscriptionRequired',
  TRIAL_CREDITS_EXHAUSTED: 'trialCreditsExhausted',
  NO_ACTIVE_SUBSCRIPTION: 'noActiveSubscription',
  ROUTINE_OWNER_LOCKED: 'ownerLocked',
  ROUTINE_INTEGRATION_UNAVAILABLE: 'integrationUnavailable',
  RUN_MAX_ITERATIONS_REACHED: 'maxIterations',
  permission_missing: 'permissionMissing',
};

/** The `failureReason.*` translation key for a stored failure or skip reason code. */
export function failureReasonKey(reason: string | null): string {
  if (reason === null) return 'failureReason.unknown';
  if (CREDIT_REASONS.has(reason)) return 'failureReason.credits';
  if (MODEL_REASONS.has(reason)) return 'failureReason.model';
  return `failureReason.${KNOWN_REASONS[reason] ?? 'unknown'}`;
}
