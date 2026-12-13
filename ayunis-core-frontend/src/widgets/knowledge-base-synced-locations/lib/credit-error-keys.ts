/**
 * Why no sync may be started right now: the organization's or the user's
 * credits or the trial credits are used up, or the organization has neither a
 * subscription nor a trial.
 */
export const CREDIT_ERROR_KEYS: Partial<Record<string, string>> = {
  CREDIT_BUDGET_EXCEEDED: 'detail.syncedLocations.errors.creditBudgetExceeded',
  USER_CREDIT_LIMIT_EXCEEDED:
    'detail.syncedLocations.errors.userCreditLimitExceeded',
  TEAM_CREDIT_LIMIT_EXCEEDED:
    'detail.syncedLocations.errors.teamCreditLimitExceeded',
  TRIAL_CREDITS_EXHAUSTED:
    'detail.syncedLocations.errors.trialCreditsExhausted',
  NO_ACTIVE_SUBSCRIPTION: 'detail.syncedLocations.errors.noActiveSubscription',
};
