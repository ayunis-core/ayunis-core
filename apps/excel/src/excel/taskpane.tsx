import { StrictMode } from "react";
import ReactDOM from "react-dom/client";
import { I18nextProvider } from "react-i18next";
import { configureApiTransport } from "@ayunis/api-client/transport";
import {
  officeDialogAvailable,
  officeDisplayLanguage,
  officeReady,
} from "@ayunis/office-addin/office";
import { createOfficeAddinSession } from "@ayunis/office-addin/session";
import { createOfficeSignInDialog } from "@ayunis/office-addin/sign-in-dialog";
import {
  EXCEL_CLIENT,
  EXCEL_LOGIN_PATH,
  EXCEL_REFRESH_TOKEN_KEY,
  paneApiBaseUrl,
} from "@/excel/api/config";
import { applyExcelLanguage, createExcelI18n } from "@/excel/lib/i18n";
import { ExcelChatApp } from "@/excel/ui/ExcelChatApp";
import { TaskPane } from "@/excel/ui/TaskPane";
import "@/excel/taskpane.css";

const openSignInDialog = createOfficeSignInDialog({
  client: EXCEL_CLIENT,
  loginPath: EXCEL_LOGIN_PATH,
});

function mountPane(): void {
  const session = createOfficeAddinSession({
    baseUrl: paneApiBaseUrl,
    refreshTokenKey: EXCEL_REFRESH_TOKEN_KEY,
  });
  configureApiTransport(session.transport);
  const i18n = createExcelI18n(officeDisplayLanguage());
  void officeReady().then(
    () => applyExcelLanguage(i18n, officeDisplayLanguage()),
    () => undefined,
  );
  const root = document.getElementById("app");
  if (!root) return;
  ReactDOM.createRoot(root).render(
    <StrictMode>
      <I18nextProvider i18n={i18n}>
        <TaskPane
          session={session}
          officeAvailable={officeDialogAvailable}
          openSignInDialog={openSignInDialog}
        >
          {(user) => (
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
