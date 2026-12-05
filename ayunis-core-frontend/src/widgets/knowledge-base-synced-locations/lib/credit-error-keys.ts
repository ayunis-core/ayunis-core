/** Why no sync may be started right now: the organization's or the user's credits are used up. */
export const CREDIT_ERROR_KEYS: Partial<Record<string, string>> = {
  CREDIT_BUDGET_EXCEEDED: 'detail.syncedLocations.errors.creditBudgetExceeded',
  USER_CREDIT_LIMIT_EXCEEDED:
    'detail.syncedLocations.errors.userCreditLimitExceeded',
  TEAM_CREDIT_LIMIT_EXCEEDED:
    'detail.syncedLocations.errors.teamCreditLimitExceeded',
};
