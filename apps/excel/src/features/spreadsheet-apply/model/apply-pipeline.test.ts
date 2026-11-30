import { describe, expect, it, vi } from "vitest";
import {
  createSpreadsheetApplyPipeline,
  type SpreadsheetApplyTargetStrategy,
} from "@/features/spreadsheet-apply/model/apply-pipeline";
import type { ExcelSpreadsheetProposal } from "@/features/spreadsheet-proposal/model/spreadsheet-proposal";

function proposal(version = 2): ExcelSpreadsheetProposal {
  return {
    artifactId: "8fd8f6d3-49c1-46bf-8ca9-3573e098c39e",
    version,
    title: "Department overview",
    shape: { dataRows: 1, columns: 1 },
    hasFormulas: false,
    content: { columns: ["Name"], rows: [["Ayunis"]] },
    preview: {
      columns: ["Name"],
      rows: [["Ayunis"]],
      hiddenRows: 0,
      hiddenColumns: 0,
    },
  };
}

function strategy(): SpreadsheetApplyTargetStrategy {
  return {
    apply: vi.fn().mockResolvedValue({
      ok: true,
      worksheetName: "Department overview",
      address: "A1:A2",
    }),
  };
}

describe("createSpreadsheetApplyPipeline", () => {
  it("revalidates the exact proposal version before delegating", async () => {
    const approved = proposal();
    const target = strategy();
    const result = await createSpreadsheetApplyPipeline(target).apply(
      approved,
      vi.fn().mockResolvedValue({ ok: true, proposal: approved }),
    );

    expect(result).toEqual({
      ok: true,
      worksheetName: "Department overview",
      address: "A1:A2",
    });
    expect(target.apply).toHaveBeenCalledOnce();
    expect(target.apply).toHaveBeenCalledWith(approved);
  });

  it("refuses a changed version before the target can write", async () => {
    const target = strategy();
    const result = await createSpreadsheetApplyPipeline(target).apply(
      proposal(2),
      vi.fn().mockResolvedValue({ ok: true, proposal: proposal(3) }),
    );

    expect(result).toEqual({ ok: false, code: "proposal_changed" });
    expect(target.apply).not.toHaveBeenCalled();
  });

  it("maps an unexpected target failure to a workbook write error", async () => {
    const approved = proposal();
    const target = strategy();
    vi.mocked(target.apply).mockRejectedValue(new Error("Office unavailable"));

    await expect(
      createSpreadsheetApplyPipeline(target).apply(
        approved,
        vi.fn().mockResolvedValue({ ok: true, proposal: approved }),
      ),
    ).resolves.toEqual({ ok: false, code: "write_failed" });
  });

  it.each([
    ["invalid current artifact", vi.fn().mockResolvedValue({ ok: false })],
    [
      "failed artifact request",
      vi.fn().mockRejectedValue(new Error("offline")),
    ],
  ])("reports %s without writing", async (_name, revalidate) => {
    const target = strategy();
    const result = await createSpreadsheetApplyPipeline(target).apply(
      proposal(),
      revalidate,
    );

    expect(result).toEqual({ ok: false, code: "proposal_unavailable" });
    expect(target.apply).not.toHaveBeenCalled();
  });
});
