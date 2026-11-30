import type {
  ExcelSpreadsheetProposal,
  ExcelSpreadsheetProposalResult,
} from "@/features/spreadsheet-proposal/model/spreadsheet-proposal";

export type SpreadsheetApplyErrorCode =
  | "proposal_changed"
  | "proposal_unavailable"
  | "write_failed"
  | "cleanup_failed";

export type SpreadsheetApplyResult =
  | {
      readonly ok: true;
      readonly worksheetName: string;
      readonly address: string;
    }
  | { readonly ok: false; readonly code: SpreadsheetApplyErrorCode };

export type SpreadsheetProposalRevalidation =
  () => Promise<ExcelSpreadsheetProposalResult>;

export interface SpreadsheetApplyTargetStrategy {
  apply(proposal: ExcelSpreadsheetProposal): Promise<SpreadsheetApplyResult>;
}

export interface SpreadsheetApplyPipeline {
  apply(
    approved: ExcelSpreadsheetProposal,
    revalidate: SpreadsheetProposalRevalidation,
  ): Promise<SpreadsheetApplyResult>;
}

function isSameProposal(
  approved: ExcelSpreadsheetProposal,
  current: ExcelSpreadsheetProposal,
): boolean {
  return (
    approved.artifactId === current.artifactId &&
    approved.version === current.version
  );
}

export function createSpreadsheetApplyPipeline(
  target: SpreadsheetApplyTargetStrategy,
): SpreadsheetApplyPipeline {
  return {
    async apply(approved, revalidate) {
      let current: ExcelSpreadsheetProposalResult;
      try {
        current = await revalidate();
      } catch {
        return { ok: false, code: "proposal_unavailable" };
      }
      if (!current.ok) return { ok: false, code: "proposal_unavailable" };
      if (!isSameProposal(approved, current.proposal)) {
        return { ok: false, code: "proposal_changed" };
      }
      try {
        return await target.apply(current.proposal);
      } catch {
        return { ok: false, code: "write_failed" };
      }
    },
  };
}
