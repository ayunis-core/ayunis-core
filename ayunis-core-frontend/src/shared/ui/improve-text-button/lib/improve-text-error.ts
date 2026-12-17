import type { i18n as I18n } from 'i18next';
import { AxiosError } from 'axios';
import extractErrorData from '@/shared/api/extract-error-data';
import { fairUseLimitOf, fairUseMessage } from '@ayunis/chat/fair-use';

const LIMIT_CODES = new Set([
  'QUOTA_EXCEEDED',
  'CREDIT_BUDGET_EXCEEDED',
  'USER_CREDIT_LIMIT_EXCEEDED',
  'TEAM_CREDIT_LIMIT_EXCEEDED',
]);

/**
 * The `common` translation key for a failed rewrite. Each improver endpoint
 * names its own empty-answer and anonymous-only codes.
 */
export function improveTextErrorKey(
  error: unknown,
  codes: { emptyAnswer: string; anonymousOnly: string },
): string {
  let code: string | undefined;
  try {
    code = extractErrorData(error).code;
  } catch {
    return 'improveText.error';
  }
  if (code === codes.emptyAnswer) return 'improveText.emptyAnswer';
  if (code === codes.anonymousOnly) return 'improveText.anonymousOnly';
  if (code === 'NO_DEFAULT_MODEL_FOUND') return 'improveText.noModel';
  if (code === 'TRIAL_CREDITS_EXHAUSTED')
    return 'improveText.trialCreditsExhausted';
  if (code === 'NO_ACTIVE_SUBSCRIPTION')
    return 'improveText.noActiveSubscription';
  if (code && LIMIT_CODES.has(code)) return 'improveText.limitReached';
  return 'improveText.error';
}

/** The message for a failed rewrite, in `i18n`'s current language. */
export function improveTextErrorMessage(
  error: unknown,
  codes: { emptyAnswer: string; anonymousOnly: string },
  i18n: I18n,
): string {
  if (error instanceof AxiosError) {
    const { code, metadata } = extractErrorData(error);
    if (code === 'FAIR_USE_LIMIT_REACHED') {
      return fairUseMessage(i18n, fairUseLimitOf(metadata));
    }
  }
  return i18n.t(improveTextErrorKey(error, codes), { ns: 'common' });
}
