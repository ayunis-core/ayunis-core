import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import type { RunErrorResponseDto } from '@ayunis/api-client/schemas';
import { showError } from '@/shared/lib/toast';
import { fairUseLimitOf, fairUseMessage } from '@ayunis/chat/fair-use';

export function useRunErrorHandler() {
  const { t, i18n } = useTranslation('chat');

  return useCallback(
    (error: RunErrorResponseDto) => {
      switch (error.code) {
        case 'EXECUTION_ERROR':
          showError(t('chat.errorExecutionError'));
          break;
        case 'INFERENCE_IMAGE_TOO_LARGE':
          showError(t('chat.errorImageTooLarge'));
          break;
        case 'INFERENCE_TIMEOUT':
          showError(t('chat.errorInferenceTimeout'));
          break;
        case 'INFERENCE_MALFORMED_TOOL_CALL':
          showError(
            error.details?.malformedReason === 'token_limit_reached'
              ? t('chat.errorMalformedToolCallTokenLimit')
              : t('chat.errorMalformedToolCall'),
          );
          break;
        case 'INFERENCE_OUTPUT_LIMIT':
          showError(t('chat.errorOutputLimit'));
          break;
        case 'RUN_NO_MODEL_FOUND':
          showError(t('chat.errorNoModelFound'));
          break;
        case 'RUN_MAX_ITERATIONS_REACHED':
          showError(t('chat.errorMaxIterationsReached'));
          break;
        case 'RUN_TOOL_NOT_FOUND':
          showError(t('chat.errorToolNotFound'));
          break;
        case 'RUN_TOOL_EXECUTION_FAILED':
          showError(t('chat.errorToolExecutionFailed'));
          break;
        case 'RUN_ANONYMIZATION_UNAVAILABLE':
        case 'PROVIDER_UNAVAILABLE_CONNECTION_ANONYMIZE':
        case 'PROVIDER_UNAVAILABLE_TIMEOUT_ANONYMIZE':
        case 'PROVIDER_UNAVAILABLE_SERVER_ANONYMIZE':
        case 'PROVIDER_UNAVAILABLE_REJECTED_ANONYMIZE':
          showError(t('chat.errorAnonymizationUnavailable'));
          break;
        case 'ANONYMIZATION_INPUT_TOO_LONG':
          showError(t('chat.errorAnonymizationInputTooLong'));
          break;
        case 'RUN_CONTEXT_BUDGET_EXCEEDED':
          showError(t('chat.errorContextBudgetExceeded'));
          break;
        case 'RUN_IMAGE_LIMIT_EXCEEDED':
          showError(
            t('chat.errorImageLimitExceeded', {
              max: Number(error.details?.maxImages),
            }),
          );
          break;
        case 'RUN_THREAD_BUSY':
          showError(t('chat.errorThreadBusy'));
          break;
        case 'QUOTA_EXCEEDED': {
          const retryMinutes = error.details?.retryAfterSeconds
            ? Math.ceil(Number(error.details.retryAfterSeconds) / 60)
            : null;
          showError(
            retryMinutes
              ? t('chat.errorQuotaExceededWithTime', { minutes: retryMinutes })
              : t('chat.errorQuotaExceeded'),
          );
          break;
        }
        case 'FAIR_USE_LIMIT_REACHED':
          showError(fairUseMessage(i18n, fairUseLimitOf(error.details)));
          break;
        case 'CREDIT_BUDGET_EXCEEDED':
          showError(t('chat.errorCreditBudgetExceeded'));
          break;
        case 'USER_CREDIT_LIMIT_EXCEEDED':
          showError(t('chat.errorUserCreditLimitExceeded'));
          break;
        case 'TEAM_CREDIT_LIMIT_EXCEEDED':
          showError(t('chat.errorTeamCreditLimitExceeded'));
          break;
        case 'TRIAL_CREDITS_EXHAUSTED':
          showError(t('chat.errorTrialCreditsExhausted'));
          break;
        case 'NO_ACTIVE_SUBSCRIPTION':
          showError(t('chat.errorNoActiveSubscription'));
          break;
        case undefined:
        default:
          showError(t('chat.errorUnexpected'));
      }
    },
    [t, i18n],
  );
}
