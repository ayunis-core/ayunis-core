import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useArtifactsControllerFindOne } from "@ayunis/api-client/endpoints";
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
    const { container } = render(
      <SpreadsheetProposalCard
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
});
