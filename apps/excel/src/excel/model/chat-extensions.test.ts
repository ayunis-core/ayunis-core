import { describe, expect, it, vi } from "vitest";
import type { ClientToolExecutor } from "@ayunis/chat/surface";
import type { ExcelWorkbookAdapter } from "@/excel/host/workbook-adapter";
import { createExcelClientTools } from "@/excel/model/chat-extensions";
import {
  EXCEL_READ_RANGE_TOOL,
  type ExcelReadRangeDependencies,
} from "@/features/read-range/lib/read-range";

describe("createExcelClientTools", () => {
  it("registers one result-bearing tool scoped to this workbook pane", async () => {
    const adapter = {
      runRead: vi.fn().mockResolvedValue("range result"),
      runWrite: vi.fn(),
    } as unknown as ExcelWorkbookAdapter;
    const dispatch = createExcelClientTools(adapter);
    const registration = dispatch.registry.get(EXCEL_READ_RANGE_TOOL);
    const call = {
      id: "call-1",
      name: EXCEL_READ_RANGE_TOOL,
      params: { target: "selection" },
    };
    const signal = new AbortController().signal;

    expect([...dispatch.registry.keys()]).toEqual([EXCEL_READ_RANGE_TOOL]);
    expect(dispatch.expectsResult?.(call)).toBe(true);
    expect(dispatch.contextKey).toBe(adapter);
    expect(dispatch.resumeOnOpen).toBeUndefined();
    expect(registration?.execute).toBeDefined();
    await expect(
      dispatch.invoke(
        registration?.execute as ClientToolExecutor<
          ExcelReadRangeDependencies,
          string
        >,
        call,
        signal,
      ),
    ).resolves.toBe("range result");
  });
});
