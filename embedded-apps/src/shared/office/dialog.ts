import { officeConfig as dialog } from '@selected-office';
import { handOverOfficeSession } from './session-handoff';
import { officeDisplayLanguage } from './office';

void handOverOfficeSession({
  apiBaseUrl: dialog.apiBaseUrl,
  client: dialog.client,
  statusElement: document.getElementById('status'),
  copy: () => {
    const i18n = dialog.createI18n(officeDisplayLanguage());
    return {
      connectingText: i18n.t('dialog.connecting'),
      officeRequiredText: i18n.t('dialog.hostRequired', {
        defaultValue: i18n.t('dialog.outlookRequired'),
      }),
    };
  },
});
