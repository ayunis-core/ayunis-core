import { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';
import '@/outlook/taskpane.css';
import { createOfficeAddinRuntime } from '@ayunis/office-addin/runtime';
import {
  OUTLOOK_CLIENT,
  OUTLOOK_LOGIN_PATH,
  OUTLOOK_REFRESH_TOKEN_KEY,
  paneApiBaseUrl,
} from '@/outlook/api/config';
import { createOutlookI18n } from '@/outlook/lib/i18n';
import { TaskPane } from '@/outlook/ui/TaskPane';
import { OutlookChatApp } from '@/outlook/ui/OutlookChatApp';

function mountPane(): void {
  const runtime = createOfficeAddinRuntime({
    apiBaseUrl: paneApiBaseUrl,
    client: OUTLOOK_CLIENT,
    loginPath: OUTLOOK_LOGIN_PATH,
    refreshTokenKey: OUTLOOK_REFRESH_TOKEN_KEY,
    createI18n: createOutlookI18n,
  });
  const root = document.getElementById('app');
  if (!root) return;
  ReactDOM.createRoot(root).render(
    <StrictMode>
      <I18nextProvider i18n={runtime.i18n}>
        <TaskPane runtime={runtime}>
          {(user, session) => (
            <OutlookChatApp
              key={user.orgId + ':' + user.id}
              user={user}
              session={session}
            />
          )}
        </TaskPane>
      </I18nextProvider>
    </StrictMode>,
  );
}

mountPane();
