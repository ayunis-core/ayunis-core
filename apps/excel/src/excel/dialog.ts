import { handOverOfficeSession } from "@ayunis/office-addin/session-handoff";
import { officeDisplayLanguage } from "@ayunis/office-addin/office";
import { EXCEL_CLIENT, paneApiBaseUrl } from "@/excel/api/config";
import { createExcelI18n } from "@/excel/lib/i18n";

async function handOver(): Promise<void> {
  await handOverOfficeSession({
    apiBaseUrl: paneApiBaseUrl,
    client: EXCEL_CLIENT,
    statusElement: document.getElementById("status"),
    copy: () => {
      const i18n = createExcelI18n(officeDisplayLanguage());
      return {
        connectingText: i18n.t("dialog.connecting"),
        officeRequiredText: i18n.t("dialog.hostRequired"),
      };
    },
  });
}

void handOver();
