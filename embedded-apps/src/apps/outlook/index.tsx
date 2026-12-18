import { officeConfig } from './office';
import { defineApp } from '@/bootstrap/define-app';
import { createOfficeAddinRuntime } from '@/shared/office/runtime';
import { TaskPane } from './ui/TaskPane';
import { OutlookChatApp } from './ui/OutlookChatApp';
import './taskpane.css';

export default defineApp({
  id: 'outlook',
  auth: () => createOfficeAddinRuntime(officeConfig),
  render: (runtime) => (
    <TaskPane runtime={runtime}>
      {(user, session, sessionKey) => (
        <OutlookChatApp user={user} session={session} sessionKey={sessionKey} />
      )}
    </TaskPane>
  ),
});
