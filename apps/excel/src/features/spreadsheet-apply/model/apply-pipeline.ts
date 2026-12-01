import type {
  ExcelSpreadsheetProposal,
  ExcelSpreadsheetProposalResult,
} from "@/features/spreadsheet-proposal/model/spreadsheet-proposal";

export interface NewWorksheetTarget {
  readonly kind: "new_worksheet";
}

export interface SelectedRangeTarget {
  readonly kind: "selected_range";
  readonly worksheetName: string;
  readonly address: string;
  readonly anchorAddress: string;
  readonly rowIndex: number;
  readonly columnIndex: number;
  readonly rowCount: number;
  readonly columnCount: number;
}

export interface ApplyConfirmationDetail {
  readonly labelKey?: string;
  readonly value: string;
}

export interface SourceRangeTarget {
  readonly kind: "source_range";
  readonly sourceSnapshotId: string;
  readonly worksheetName: string;
  readonly sourceAddress: string;
  readonly address: string;
  readonly rowIndex: number;
  readonly columnIndex: number;
  readonly rowCount: number;
  readonly columnCount: number;
  readonly changedColumns: readonly string[];
  readonly confirmationDetails: readonly ApplyConfirmationDetail[];
}

export type SpreadsheetApplyTarget =
  NewWorksheetTarget | SelectedRangeTarget | SourceRangeTarget;
type SpreadsheetApplyTargetKind = SpreadsheetApplyTarget["kind"];

export type SpreadsheetApplyErrorCode =
  | "proposal_changed"
  | "proposal_unavailable"
  | "selection_invalid"
  | "source_formula_target"
  | "source_changed"
  | "source_resized"
  | "source_unavailable"
  | "target_changed"
  | "target_filtered"
  | "target_occupied"
  | "target_protected"
  | "target_spill"
  | "target_unavailable"
  | "target_unsafe"
  | "target_unsupported"
  | "transform_no_changes"
  | "transform_shape_invalid"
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

export type SpreadsheetApplyTargetPlanResult<
  Target extends SpreadsheetApplyTarget = SpreadsheetApplyTarget,
> =
  | { readonly ok: true; readonly target: Target }
  | { readonly ok: false; readonly code: SpreadsheetApplyErrorCode };

export interface SpreadsheetApplyTargetStrategy<
  Target extends SpreadsheetApplyTarget = SpreadsheetApplyTarget,
> {
  isAvailable(proposal: ExcelSpreadsheetProposal): boolean;
  prepare(
    proposal: ExcelSpreadsheetProposal,
  ): Promise<SpreadsheetApplyTargetPlanResult<Target>>;
  apply(
    proposal: ExcelSpreadsheetProposal,
    target: Target,
  ): Promise<SpreadsheetApplyResult>;
}

export interface SpreadsheetApplyTargetPresentation {
  readonly buttonKey: string;
  readonly preparingKey: string;
  readonly applyingKey: string;
  readonly confirmButtonKey: string;
  readonly confirmTitleKey: string;
  readonly confirmDescriptionKey: string;
  readonly successKey: string;
  readonly successValue: "address" | "worksheetName";
  readonly confirmationDetail: "address" | "none";
  readonly emphasis: "primary" | "secondary";
  readonly testId: string;
  readonly errorKeys?: Partial<Record<SpreadsheetApplyErrorCode, string>>;
}

export interface SpreadsheetApplyTargetDefinition<
  Target extends SpreadsheetApplyTarget = SpreadsheetApplyTarget,
> {
  readonly kind: Target["kind"];
  readonly strategy: SpreadsheetApplyTargetStrategy<Target>;
  readonly presentation: SpreadsheetApplyTargetPresentation;
}

export type SpreadsheetApplyTargetRegistry = {
  readonly [
    Kind in SpreadsheetApplyTargetKind
  ]: SpreadsheetApplyTargetDefinition<
    Extract<SpreadsheetApplyTarget, { kind: Kind }>
  >;
};

interface SpreadsheetApplyTargetExecutor {
  apply(
    proposal: ExcelSpreadsheetProposal,
    target: SpreadsheetApplyTarget,
  ): Promise<SpreadsheetApplyResult>;
}

export interface SpreadsheetApplyPipeline {
  apply(
    approved: ExcelSpreadsheetProposal,
    target: SpreadsheetApplyTarget,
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
  executor: SpreadsheetApplyTargetExecutor,
): SpreadsheetApplyPipeline {
  return {
    async apply(approved, target, revalidate) {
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
        return await executor.apply(current.proposal, target);
      } catch {
        return { ok: false, code: "write_failed" };
      }
    },
  };
}

export function createSpreadsheetApplyTargetRouter(
  registry: SpreadsheetApplyTargetRegistry,
): SpreadsheetApplyTargetExecutor {
  return {
    apply(proposal, target) {
      switch (target.kind) {
        case "new_worksheet":
          return registry.new_worksheet.strategy.apply(proposal, target);
        case "selected_range":
          return registry.selected_range.strategy.apply(proposal, target);
        case "source_range":
          return registry.source_range.strategy.apply(proposal, target);
      }
    },
  };
}
