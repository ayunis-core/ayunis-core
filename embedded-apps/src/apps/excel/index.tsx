import { officeConfig } from './office';
import { defineApp } from '@/bootstrap/define-app';
import { createOfficeAddinRuntime } from '@/shared/office/runtime';
import { TaskPane } from './ui/TaskPane';
import { ExcelChatApp } from './ui/ExcelChatApp';
import './taskpane.css';

export default defineApp({
  id: 'excel',
  auth: () => createOfficeAddinRuntime(officeConfig),
  render: (runtime) => (
    <TaskPane runtime={runtime}>
      {(user, session, sessionKey) => (
        <ExcelChatApp user={user} session={session} sessionKey={sessionKey} />
      )}
    </TaskPane>
  ),
});
