import { officeDisplayLanguage } from '@ayunis/office-addin/office';
import { handOverOfficeSession } from '@ayunis/office-addin/session-handoff';
import { wordAuthConfig } from '@/config';
import { createWordI18n } from '@/i18n';

void handOverOfficeSession({
  apiBaseUrl: wordAuthConfig.apiBaseUrl,
  client: wordAuthConfig.client,
  statusElement: document.getElementById('status'),
  copy: () => {
    const { t } = createWordI18n(officeDisplayLanguage());
    return {
      connectingText: t('dialog.connecting'),
      officeRequiredText: t('dialog.hostRequired'),
    };
  },
});
