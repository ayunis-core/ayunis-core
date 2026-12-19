import { useTranslation } from 'react-i18next';
import {
  threadRunLifecycle,
  useIsThreadRunActive,
} from '@/features/thread-run';
import { showError } from '@/shared/lib/toast';
import type { JsxFixAction } from '@/widgets/jsx-artifact-renderer';

/** The panel's "Have the assistant fix it" sends its message to this chat. */
export function useJsxFixAction(threadId: string): JsxFixAction {
  const { t } = useTranslation('artifacts');
  const isRunning = useIsThreadRunActive(threadId);
  return {
    disabled: isRunning,
    request: (message) => {
      if (!threadRunLifecycle.requestMessage(threadId, message)) {
        showError(t('jsx.fix.busy'));
      }
    },
  };
}
