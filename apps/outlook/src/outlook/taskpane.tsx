import { mountOfficeAddin } from '@ayunis/office-addin/mount';
import {
  OUTLOOK_CLIENT,
  OUTLOOK_LOGIN_PATH,
  OUTLOOK_REFRESH_TOKEN_KEY,
  paneApiBaseUrl,
} from '@/outlook/api/config';
import { createOutlookI18n } from '@/outlook/lib/i18n';
import { TaskPane } from '@/outlook/ui/TaskPane';
import { OutlookChatApp } from '@/outlook/ui/OutlookChatApp';
import '@/outlook/taskpane.css';

mountOfficeAddin(
  {
    apiBaseUrl: paneApiBaseUrl,
    client: OUTLOOK_CLIENT,
    loginPath: OUTLOOK_LOGIN_PATH,
    refreshTokenKey: OUTLOOK_REFRESH_TOKEN_KEY,
    createI18n: createOutlookI18n,
  },
  (runtime) => (
    <TaskPane runtime={runtime}>
      {(user, session, sessionKey) => (
        <OutlookChatApp user={user} session={session} sessionKey={sessionKey} />
      )}
    </TaskPane>
  ),
);
