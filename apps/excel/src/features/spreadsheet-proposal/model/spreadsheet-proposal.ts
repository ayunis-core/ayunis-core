import type { ArtifactResponseDto } from "@ayunis/api-client/schemas";
import {
  isFormulaCell,
  isSameSheetFormula,
  parseSpreadsheetContent,
  type SpreadsheetCell,
  type SpreadsheetContentV1,
  type SpreadsheetGrid,
} from "@ayunis/spreadsheet-format";

const ARTIFACT_ID_PATTERN =
  /Artifact ID:\s*([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i;
const PREVIEW_COLUMNS = 5;
const PREVIEW_ROWS = 5;

export interface ExcelSpreadsheetProposal {
  readonly artifactId: string;
  readonly version: number;
  readonly title: string;
  readonly shape: { readonly dataRows: number; readonly columns: number };
  readonly hasFormulas: boolean;
  readonly content: SpreadsheetGrid;
  readonly sourceSnapshotId?: string;
  readonly preview: SpreadsheetGrid & {
    readonly hiddenRows: number;
    readonly hiddenColumns: number;
  };
}

export type ExcelSpreadsheetProposalResult =
  | { readonly ok: true; readonly proposal: ExcelSpreadsheetProposal }
  | { readonly ok: false; readonly reason: string };

export function hasWorksheetBoundFormulas(
  proposal: ExcelSpreadsheetProposal,
): boolean {
  return Boolean(proposal.sourceSnapshotId && proposal.hasFormulas);
}

export function artifactIdFromSpreadsheetResult(
  result: string | undefined,
): string | null {
  return result?.match(ARTIFACT_ID_PATTERN)?.[1] ?? null;
}

function parseProposalContent(raw: string): SpreadsheetContentV1 | null {
  try {
    return parseSpreadsheetContent(raw, { requireCanonicalRows: true });
  } catch {
    return null;
  }
}

function projectPreview(content: SpreadsheetGrid) {
  return {
    columns: content.columns.slice(0, PREVIEW_COLUMNS),
    rows: content.rows
      .slice(0, PREVIEW_ROWS)
      .map((row) => row.slice(0, PREVIEW_COLUMNS)),
    hiddenRows: Math.max(0, content.rows.length - PREVIEW_ROWS),
    hiddenColumns: Math.max(0, content.columns.length - PREVIEW_COLUMNS),
  };
}

export function createExcelSpreadsheetProposal(
  artifact: ArtifactResponseDto,
  threadId: string,
  sourceSnapshotId?: string,
): ExcelSpreadsheetProposalResult {
  if (artifact.type !== "spreadsheet" || artifact.threadId !== threadId) {
    return { ok: false, reason: "artifact_mismatch" };
  }
  const current = artifact.versions?.find(
    (version) => version.versionNumber === artifact.currentVersionNumber,
  );
  if (!current) return { ok: false, reason: "version_missing" };
  const content = parseProposalContent(current.content);
  if (!content) return { ok: false, reason: "invalid_content" };
  // Persisted artifacts may predate the backend check, so Apply enforces it too.
  const isUnsafe = (cell: SpreadsheetCell) =>
    isFormulaCell(cell) && !isSameSheetFormula(cell);
  if (content.rows.some((row) => row.some(isUnsafe))) {
    return { ok: false, reason: "unsafe_formula" };
  }
  return {
    ok: true,
    proposal: {
      artifactId: artifact.id,
      version: current.versionNumber,
      title: artifact.title,
      shape: {
        dataRows: content.rows.length,
        columns: content.columns.length,
      },
      hasFormulas: content.rows.some((row) => row.some(isFormulaCell)),
      content,
      ...(sourceSnapshotId && { sourceSnapshotId }),
      preview: projectPreview(content),
    },
  };
}
