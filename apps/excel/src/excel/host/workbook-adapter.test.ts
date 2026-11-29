import { afterEach, describe, expect, it, vi } from "vitest";
import { createExcelWorkbookAdapter } from "@/excel/host/workbook-adapter";

function stubExcelRun(context: Excel.RequestContext) {
  const run = vi.fn(
    async (callback: (current: Excel.RequestContext) => Promise<unknown>) =>
      callback(context),
  );
  vi.stubGlobal("Excel", { run });
  return run;
}

describe("createExcelWorkbookAdapter", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("projects a read only after loaded workbook values are synchronized", async () => {
    const loaded = { value: "before sync" };
    const context = {
      sync: vi.fn(async () => {
        loaded.value = "after sync";
      }),
    } as unknown as Excel.RequestContext;
    stubExcelRun(context);

    const result = await createExcelWorkbookAdapter().runRead({
      load: () => loaded,
      project: (current) => current.value,
    });

    expect(result).toBe("after sync");
    expect(context.sync).toHaveBeenCalledOnce();
  });

  it("synchronizes queued writes before resolving", async () => {
    const order: string[] = [];
    const context = {
      sync: vi.fn(async () => {
        order.push("sync");
      }),
    } as unknown as Excel.RequestContext;
    stubExcelRun(context);

    const result = await createExcelWorkbookAdapter().runWrite(async () => {
      order.push("write");
      return "written";
    });

    expect(result).toBe("written");
    expect(order).toEqual(["write", "sync"]);
  });
});
