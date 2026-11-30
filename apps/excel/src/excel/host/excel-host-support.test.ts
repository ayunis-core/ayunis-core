import { describe, expect, it } from "vitest";
import { resolveExcelHostSupport } from "@/excel/host/excel-host-support";

describe("resolveExcelHostSupport", () => {
  it("accepts Excel only when the required API and dialog are available", () => {
    expect(
      resolveExcelHostSupport({
        host: "Excel",
        excelApiSupported: true,
        dialogSupported: true,
      }),
    ).toBe("supported");
  });

  it.each([
    [
      { host: "Outlook", excelApiSupported: true, dialogSupported: true },
      "wrongHost",
    ],
    [
      { host: "Excel", excelApiSupported: false, dialogSupported: true },
      "unsupportedApi",
    ],
    [
      { host: "Excel", excelApiSupported: true, dialogSupported: false },
      "unsupportedDialog",
    ],
  ] as const)("rejects unsupported host capabilities", (input, expected) => {
    expect(resolveExcelHostSupport(input)).toBe(expected);
  });
});
