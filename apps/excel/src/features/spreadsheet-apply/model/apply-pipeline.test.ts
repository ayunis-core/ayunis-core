import { describe, expect, it, vi } from "vitest";
import {
  createSpreadsheetApplyPipeline,
  createSpreadsheetApplyTargetRouter,
  type SelectedRangeTarget,
  type SpreadsheetApplyTarget,
  type SpreadsheetApplyTargetPresentation,
  type SpreadsheetApplyTargetRegistry,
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

const presentation: SpreadsheetApplyTargetPresentation = {
  buttonKey: "button",
  preparingKey: "preparing",
  applyingKey: "applying",
  confirmButtonKey: "confirm",
  confirmTitleKey: "confirmTitle",
  confirmDescriptionKey: "confirmDescription",
  successKey: "success",
  successValue: "worksheetName",
  confirmationDetail: "none",
  emphasis: "primary",
  testId: "target",
};

function strategy<Target extends SpreadsheetApplyTarget>(
  target: Target,
): SpreadsheetApplyTargetStrategy<Target> {
  return {
    prepare: vi.fn().mockResolvedValue({ ok: true, target }),
    apply: vi.fn().mockResolvedValue({
      ok: true,
      worksheetName: "Department overview",
      address: "A1:A2",
    }),
  };
}

function registry(
  newWorksheet: SpreadsheetApplyTargetStrategy<{ kind: "new_worksheet" }>,
  selectedRange: SpreadsheetApplyTargetStrategy<SelectedRangeTarget>,
): SpreadsheetApplyTargetRegistry {
  return {
    new_worksheet: {
      kind: "new_worksheet",
      strategy: newWorksheet,
      presentation,
    },
    selected_range: {
      kind: "selected_range",
      strategy: selectedRange,
      presentation: { ...presentation, successValue: "address" },
    },
  };
}

describe("createSpreadsheetApplyPipeline", () => {
  it("revalidates the exact proposal version before delegating", async () => {
    const approved = proposal();
    const target = strategy({ kind: "new_worksheet" });
    const result = await createSpreadsheetApplyPipeline(target).apply(
      approved,
      { kind: "new_worksheet" },
      vi.fn().mockResolvedValue({ ok: true, proposal: approved }),
    );

    expect(result).toEqual({
      ok: true,
      worksheetName: "Department overview",
      address: "A1:A2",
    });
    expect(target.apply).toHaveBeenCalledOnce();
    expect(target.apply).toHaveBeenCalledWith(approved, {
      kind: "new_worksheet",
    });
  });

  it("preserves the approved workbook target after artifact revalidation", async () => {
    const approved = proposal();
    const approvedTarget: SelectedRangeTarget = {
      kind: "selected_range",
      worksheetName: "Sheet1",
      address: "Sheet1!D4:E5",
      anchorAddress: "Sheet1!D4",
      rowIndex: 3,
      columnIndex: 3,
      rowCount: 2,
      columnCount: 2,
    };
    const current = proposal();
    const target = strategy(approvedTarget);

    await createSpreadsheetApplyPipeline(target).apply(
      approved,
      approvedTarget,
      vi.fn().mockResolvedValue({ ok: true, proposal: current }),
    );

    expect(target.apply).toHaveBeenCalledWith(current, approvedTarget);
  });

  it("refuses a changed version before the target can write", async () => {
    const target = strategy({ kind: "new_worksheet" });
    const result = await createSpreadsheetApplyPipeline(target).apply(
      proposal(2),
      { kind: "new_worksheet" },
      vi.fn().mockResolvedValue({ ok: true, proposal: proposal(3) }),
    );

    expect(result).toEqual({ ok: false, code: "proposal_changed" });
    expect(target.apply).not.toHaveBeenCalled();
  });

  it("maps an unexpected target failure to a workbook write error", async () => {
    const approved = proposal();
    const target = strategy({ kind: "new_worksheet" });
    vi.mocked(target.apply).mockRejectedValue(new Error("Office unavailable"));

    await expect(
      createSpreadsheetApplyPipeline(target).apply(
        approved,
        { kind: "new_worksheet" },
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
    const target = strategy({ kind: "new_worksheet" });
    const result = await createSpreadsheetApplyPipeline(target).apply(
      proposal(),
      { kind: "new_worksheet" },
      revalidate,
    );

    expect(result).toEqual({ ok: false, code: "proposal_unavailable" });
    expect(target.apply).not.toHaveBeenCalled();
  });
});

describe("createSpreadsheetApplyTargetRouter", () => {
  it("delegates only to the strategy selected by the approved target", async () => {
    const selectedProposal = proposal();
    const selectedTarget: SelectedRangeTarget = {
      kind: "selected_range",
      worksheetName: "Sheet1",
      address: "Sheet1!D4:D5",
      anchorAddress: "Sheet1!D4",
      rowIndex: 3,
      columnIndex: 3,
      rowCount: 2,
      columnCount: 1,
    };
    const newWorksheet = strategy({ kind: "new_worksheet" });
    const selectedRange = strategy(selectedTarget);
    const router = createSpreadsheetApplyTargetRouter(
      registry(newWorksheet, selectedRange),
    );

    await router.apply(selectedProposal, selectedTarget);

    expect(selectedRange.apply).toHaveBeenCalledWith(
      selectedProposal,
      selectedTarget,
    );
    expect(newWorksheet.apply).not.toHaveBeenCalled();
  });
});
