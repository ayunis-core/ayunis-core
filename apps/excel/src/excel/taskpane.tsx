import { mountOfficeAddin } from "@ayunis/office-addin/mount";
import {
  EXCEL_CLIENT,
  EXCEL_LOGIN_PATH,
  EXCEL_REFRESH_TOKEN_KEY,
  paneApiBaseUrl,
} from "@/excel/api/config";
import { createExcelI18n } from "@/excel/lib/i18n";
import { ExcelChatApp } from "@/excel/ui/ExcelChatApp";
import { TaskPane } from "@/excel/ui/TaskPane";
import "@/excel/taskpane.css";

mountOfficeAddin(
  {
    apiBaseUrl: paneApiBaseUrl,
    client: EXCEL_CLIENT,
    loginPath: EXCEL_LOGIN_PATH,
    refreshTokenKey: EXCEL_REFRESH_TOKEN_KEY,
    createI18n: createExcelI18n,
  },
  (runtime) => (
    <TaskPane runtime={runtime}>
      {(user, session, sessionKey) => (
        <ExcelChatApp user={user} session={session} sessionKey={sessionKey} />
      )}
    </TaskPane>
  ),
);
