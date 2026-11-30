import { officeReady, officeUi } from "@ayunis/office-addin/office";

const EXCEL_API_MIN_VERSION = "1.2";

export function isExcelApiSupported(version: string): boolean {
  return Office.context.requirements.isSetSupported("ExcelApi", version);
}

export type ExcelHostSupport =
  | "supported"
  | "officeUnavailable"
  | "wrongHost"
  | "unsupportedApi"
  | "unsupportedDialog";

interface ExcelHostCapabilities {
  readonly host: string | Office.HostType | undefined;
  readonly excelApiSupported: boolean;
  readonly dialogSupported: boolean;
}

export function resolveExcelHostSupport({
  host,
  excelApiSupported,
  dialogSupported,
}: ExcelHostCapabilities): ExcelHostSupport {
  if (String(host) !== "Excel") return "wrongHost";
  if (!excelApiSupported) return "unsupportedApi";
  if (!dialogSupported) return "unsupportedDialog";
  return "supported";
}

export async function checkExcelHostSupport(): Promise<ExcelHostSupport> {
  try {
    await officeReady();
    return resolveExcelHostSupport({
      host: Office.context.host,
      excelApiSupported: isExcelApiSupported(EXCEL_API_MIN_VERSION),
      dialogSupported: typeof officeUi()?.displayDialogAsync === "function",
    });
  } catch {
    return "officeUnavailable";
  }
}
