import { StrictMode } from "react";
import ReactDOM from "react-dom/client";
import { I18nextProvider } from "react-i18next";
import { createOfficeAddinRuntime } from "@ayunis/office-addin/runtime";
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

const runtime = createOfficeAddinRuntime({
  apiBaseUrl: paneApiBaseUrl,
  client: EXCEL_CLIENT,
  loginPath: EXCEL_LOGIN_PATH,
  refreshTokenKey: EXCEL_REFRESH_TOKEN_KEY,
  createI18n: createExcelI18n,
});

function mountPane(): void {
  const root = document.getElementById("app");
  if (!root) return;
  ReactDOM.createRoot(root).render(
    <StrictMode>
      <I18nextProvider i18n={runtime.i18n}>
        <TaskPane runtime={runtime}>
          {(user, session) => (
            <ExcelChatApp
              key={`${user.orgId}:${user.id}:${session.generation}`}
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
