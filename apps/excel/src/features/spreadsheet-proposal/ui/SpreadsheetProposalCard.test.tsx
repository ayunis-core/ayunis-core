import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useArtifactsControllerFindOne } from "@ayunis/api-client/endpoints";
import type { ArtifactResponseDto } from "@ayunis/api-client/schemas";
import type { SpreadsheetApplyPipeline } from "@/features/spreadsheet-apply/model/apply-pipeline";
import { createExcelSpreadsheetProposal } from "@/features/spreadsheet-proposal/model/spreadsheet-proposal";
import { SpreadsheetProposalCard } from "@/features/spreadsheet-proposal/ui/SpreadsheetProposalCard";

vi.mock("@ayunis/api-client/endpoints", () => ({
  useArtifactsControllerFindOne: vi.fn(),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("SpreadsheetProposalCard", () => {
  it("does not preview an older spreadsheet when the result has no artifact ID", () => {
    const artifact = {
      id: "8fd8f6d3-49c1-46bf-8ca9-3573e098c39e",
      type: "spreadsheet",
      title: "Department overview",
      createdAt: "2026-11-29T10:00:00.000Z",
    };
    vi.mocked(useArtifactsControllerFindOne).mockReturnValue({
      data: artifact,
      isError: false,
      isPending: true,
    } as unknown as ReturnType<typeof useArtifactsControllerFindOne>);
    const applyPipeline = { apply: vi.fn() } as SpreadsheetApplyPipeline;

    const { container } = render(
      <SpreadsheetProposalCard
        applyPipeline={applyPipeline}
        index={0}
        isStreaming={false}
        result="Failed to execute create_spreadsheet tool"
        threadId="thread-1"
        toolUse={{
          type: "tool_use",
          id: "call-2",
          name: "create_spreadsheet",
          params: { title: artifact.title },
        }}
      />,
    );

    expect(
      container.querySelector('[data-testid="excel-proposal-status"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('[data-testid="excel-spreadsheet-proposal"]'),
    ).toBeNull();
    expect(useArtifactsControllerFindOne).toHaveBeenCalledWith("", {
      query: { enabled: false, retry: false },
    });
  });

  it("requires confirmation and cancelling performs no write", () => {
    const fixture = readyFixture();
    const view = renderCard(fixture);

    fireEvent.click(view.getByTestId("excel-proposal-apply"));

    expect(view.getByTestId("excel-proposal-confirmation")).toBeTruthy();
    expect(view.queryByRole("alertdialog")).toBeNull();
    expect(fixture.applyPipeline.apply).not.toHaveBeenCalled();
    fireEvent.click(view.getByTestId("excel-proposal-cancel"));
    expect(fixture.applyPipeline.apply).not.toHaveBeenCalled();
    expect(view.queryByTestId("excel-proposal-confirmation")).toBeNull();
    expect(view.getByTestId("excel-proposal-apply")).toBeTruthy();
  });

  it("revalidates on confirmation and reports the created worksheet", async () => {
    const fixture = readyFixture();
    vi.mocked(fixture.applyPipeline.apply).mockImplementation(
      async (approved, revalidate) => {
        const current = await revalidate();
        expect(current).toEqual({ ok: true, proposal: approved });
        return { ok: true, worksheetName: "Plan (2)", address: "A1:B2" };
      },
    );
    const view = renderCard(fixture);

    fireEvent.click(view.getByTestId("excel-proposal-apply"));
    fireEvent.click(view.getByTestId("excel-proposal-confirm"));

    await waitFor(() => {
      expect(view.getByTestId("excel-proposal-result").textContent).toContain(
        "Plan (2)",
      );
    });
    expect(fixture.refetch).toHaveBeenCalledOnce();
    expect(fixture.applyPipeline.apply).toHaveBeenCalledOnce();
  });

  it("rejects cached proposal data when the verification request fails", async () => {
    const fixture = readyFixture();
    fixture.refetch.mockResolvedValue({
      data: fixture.artifact,
      isError: true,
    });
    vi.mocked(fixture.applyPipeline.apply).mockImplementation(
      async (_approved, revalidate) => {
        expect(await revalidate()).toEqual({
          ok: false,
          reason: "artifact_unavailable",
        });
        return { ok: false, code: "proposal_unavailable" };
      },
    );
    const view = renderCard(fixture);

    fireEvent.click(view.getByTestId("excel-proposal-apply"));
    fireEvent.click(view.getByTestId("excel-proposal-confirm"));

    await waitFor(() =>
      expect(view.getByTestId("excel-proposal-result")).toBeTruthy(),
    );
    fixture.queryResult.isError = true;
    view.rerender(card(fixture));
    expect(view.getByTestId("excel-spreadsheet-proposal")).toBeTruthy();
    expect(view.getByTestId("excel-proposal-result")).toBeTruthy();
  });

  it("applies the version that was visible when confirmation opened", async () => {
    const fixture = readyFixture();
    const view = renderCard(fixture);
    fireEvent.click(view.getByTestId("excel-proposal-apply"));
    fixture.queryResult.data = artifact(3);
    view.rerender(card(fixture));

    fireEvent.click(view.getByTestId("excel-proposal-confirm"));

    await waitFor(() =>
      expect(fixture.applyPipeline.apply).toHaveBeenCalledOnce(),
    );
    expect(fixture.applyPipeline.apply).toHaveBeenCalledWith(
      fixture.proposal,
      expect.any(Function),
    );
  });

  it("prevents a second Apply while the first workbook write is pending", async () => {
    const fixture = readyFixture();
    let finishApply: (() => void) | undefined;
    vi.mocked(fixture.applyPipeline.apply).mockReturnValue(
      new Promise((resolve) => {
        finishApply = () =>
          resolve({ ok: true, worksheetName: "Plan", address: "A1:B2" });
      }),
    );
    const view = renderCard(fixture);

    fireEvent.click(view.getByTestId("excel-proposal-apply"));
    const confirm = view.getByTestId("excel-proposal-confirm");
    fireEvent.click(confirm);
    fireEvent.click(confirm);

    expect(fixture.applyPipeline.apply).toHaveBeenCalledOnce();
    await waitFor(() =>
      expect(
        (view.getByTestId("excel-proposal-apply") as HTMLButtonElement)
          .disabled,
      ).toBe(true),
    );
    finishApply?.();
    await waitFor(() =>
      expect(
        (view.getByTestId("excel-proposal-apply") as HTMLButtonElement)
          .disabled,
      ).toBe(false),
    );
  });
});

function readyFixture() {
  const currentArtifact = artifact(2);
  const proposalResult = createExcelSpreadsheetProposal(
    currentArtifact,
    "thread-1",
  );
  if (!proposalResult.ok) throw new Error("Expected a valid proposal fixture");
  const proposal = proposalResult.proposal;
  const refetch = vi.fn().mockResolvedValue({ data: currentArtifact });
  const queryResult = {
    data: currentArtifact,
    isError: false,
    isPending: false,
    refetch,
  };
  vi.mocked(useArtifactsControllerFindOne).mockReturnValue(
    queryResult as unknown as ReturnType<typeof useArtifactsControllerFindOne>,
  );
  const applyPipeline = {
    apply: vi.fn(),
  } as unknown as SpreadsheetApplyPipeline;
  return {
    applyPipeline,
    artifact: currentArtifact,
    proposal,
    queryResult,
    refetch,
  };
}

function artifact(version: number): ArtifactResponseDto {
  const content = JSON.stringify({
    format: "spreadsheet-v1",
    columns: ["Name", "Total"],
    rows: [["Ayunis", version]],
  });
  return {
    id: "8fd8f6d3-49c1-46bf-8ca9-3573e098c39e",
    type: "spreadsheet",
    threadId: "thread-1",
    userId: "user-1",
    title: "Plan",
    currentVersionNumber: version,
    versions: [
      {
        id: `version-${version}`,
        artifactId: "8fd8f6d3-49c1-46bf-8ca9-3573e098c39e",
        versionNumber: version,
        content,
        authorType: "ASSISTANT",
        createdAt: "2026-11-29T10:00:00.000Z",
      },
    ],
    createdAt: "2026-11-29T10:00:00.000Z",
    updatedAt: "2026-11-29T10:00:00.000Z",
  };
}

function renderCard(fixture: ReturnType<typeof readyFixture>) {
  return render(card(fixture));
}

function card(fixture: ReturnType<typeof readyFixture>) {
  return (
    <SpreadsheetProposalCard
      applyPipeline={fixture.applyPipeline}
      index={0}
      isStreaming={false}
      result="Spreadsheet created. Artifact ID: 8fd8f6d3-49c1-46bf-8ca9-3573e098c39e"
      threadId="thread-1"
      toolUse={{
        type: "tool_use",
        id: "call-1",
        name: "create_spreadsheet",
        params: { title: "Plan" },
      }}
    />
  );
}
