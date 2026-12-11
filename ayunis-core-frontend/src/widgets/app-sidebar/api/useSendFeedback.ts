import { useTranslation } from 'react-i18next';
import type { UseFormReturn } from 'react-hook-form';
import { useFeedbackControllerSend } from '@ayunis/api-client';
import extractErrorData from '@/shared/api/extract-error-data';
import { setValidationErrors } from '@/shared/lib/set-validation-errors';
import { showError, showSuccess } from '@/shared/lib/toast';
import type { FeedbackFormFields } from '@/widgets/app-sidebar/model/feedback-form-fields';
import { celebrateFeedbackSent } from '@/widgets/app-sidebar/lib/celebrate-feedback-sent';

export function useSendFeedback(
  form: UseFormReturn<FeedbackFormFields>,
  onSuccess: () => void,
) {
  const { t } = useTranslation('common');
  const mutation = useFeedbackControllerSend({
    mutation: {
      onSuccess: () => {
        showSuccess(t('feedback.success'));
        onSuccess();
        celebrateFeedbackSent();
      },
      onError: (error: unknown) => {
        try {
          const { code, errors } = extractErrorData(error);
          if (code === 'VALIDATION_ERROR' && errors) {
            setValidationErrors(form, errors, t, 'feedback.validation');
          } else if (
            code === 'FEEDBACK_DELIVERY_FAILED' ||
            code === 'EMAIL_SEND_FAILED'
          ) {
            showError(t('feedback.deliveryError'));
          } else if (code === 'RATE_LIMIT_EXCEEDED') {
            showError(t('feedback.rateLimitError'));
          } else {
            showError(t('feedback.error'));
          }
        } catch {
          showError(t('feedback.error'));
        }
      },
    },
  });

  return {
    sendFeedback: (data: FeedbackFormFields) => mutation.mutate({ data }),
    isSending: mutation.isPending,
  };
}
