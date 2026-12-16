const REASON_KEYS: Readonly<Record<string, string>> = {
  QUOTA_EXCEEDED: 'chat.tools.generate_image.failureReasons.quota',
  IMAGE_CONTENT_POLICY_VIOLATION:
    'chat.tools.generate_image.failureReasons.contentPolicy',
  CREDIT_BUDGET_EXCEEDED: 'chat.errorCreditBudgetExceeded',
  USER_CREDIT_LIMIT_EXCEEDED: 'chat.errorUserCreditLimitExceeded',
  TEAM_CREDIT_LIMIT_EXCEEDED: 'chat.errorTeamCreditLimitExceeded',
  TRIAL_CREDITS_EXHAUSTED: 'chat.errorTrialCreditsExhausted',
  NO_ACTIVE_SUBSCRIPTION: 'chat.errorNoActiveSubscription',
};

/**
 * The `chat` translation key of the reason a generation failed, or undefined
 * when the code names nothing the user can act on.
 */
export function imageGenerationFailureReasonKey(
  errorCode?: string,
): string | undefined {
  return errorCode && Object.hasOwn(REASON_KEYS, errorCode)
    ? REASON_KEYS[errorCode]
    : undefined;
}
