import type { i18n as I18n } from 'i18next';
import { fairUseMessage } from '@ayunis/chat/fair-use';

const REASON_KEYS: Readonly<Record<string, string>> = {
  // Results stored while image generation still had its own limit.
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
 * The reason a generation failed, in `i18n`'s current language, or undefined
 * when the code names nothing the user can act on.
 */
export function imageGenerationFailureReason(
  errorCode: string | undefined,
  i18n: I18n,
): string | undefined {
  // A stored refusal keeps no time, so the message names none.
  if (errorCode === 'FAIR_USE_LIMIT_REACHED') return fairUseMessage(i18n, {});
  const key = imageGenerationFailureReasonKey(errorCode);
  return key ? i18n.t(key, { ns: 'chat' }) : undefined;
}

function imageGenerationFailureReasonKey(
  errorCode?: string,
): string | undefined {
  return errorCode && Object.hasOwn(REASON_KEYS, errorCode)
    ? REASON_KEYS[errorCode]
    : undefined;
}
