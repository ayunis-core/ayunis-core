import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@ayunis/ui/components/button";
import type {
  ApplyConfirmationDetail,
  SpreadsheetApplyErrorCode,
  SpreadsheetApplyPipeline,
  SpreadsheetApplyResult,
  SpreadsheetApplyTarget,
  SpreadsheetApplyTargetDefinition,
  SpreadsheetApplyTargetRegistry,
  SpreadsheetProposalRevalidation,
} from "@/features/spreadsheet-apply/model/apply-pipeline";
import type { ExcelSpreadsheetProposal } from "@/features/spreadsheet-proposal/model/spreadsheet-proposal";

type TargetKind = SpreadsheetApplyTarget["kind"];

const ERROR_TRANSLATIONS = {
  proposal_changed: "spreadsheetProposal.apply.error.changed",
  proposal_unavailable: "spreadsheetProposal.apply.error.unavailable",
  selection_invalid: "spreadsheetProposal.apply.error.selectionInvalid",
  source_formula_target: "spreadsheetProposal.sourceFormulaTarget",
  source_changed: "spreadsheetProposal.apply.error.sourceChanged",
  source_resized: "spreadsheetProposal.apply.error.sourceResized",
  source_unavailable: "spreadsheetProposal.apply.error.sourceUnavailable",
  target_changed: "spreadsheetProposal.apply.error.targetChanged",
  target_filtered: "spreadsheetProposal.apply.error.targetFiltered",
  target_occupied: "spreadsheetProposal.apply.error.targetOccupied",
  target_protected: "spreadsheetProposal.apply.error.targetProtected",
  target_spill: "spreadsheetProposal.transform.error.spill",
  target_unavailable: "spreadsheetProposal.apply.error.targetUnavailable",
  target_unsafe: "spreadsheetProposal.apply.error.targetUnsafe",
  target_unsupported: "spreadsheetProposal.apply.error.targetUnsupported",
  transform_no_changes: "spreadsheetProposal.apply.error.transformNoChanges",
  transform_shape_invalid:
    "spreadsheetProposal.apply.error.transformShapeInvalid",
  write_failed: "spreadsheetProposal.apply.error.writeFailed",
  cleanup_failed: "spreadsheetProposal.apply.error.cleanupFailed",
} as const;

interface ApplyFeedback {
  readonly result: SpreadsheetApplyResult;
  readonly targetKind: TargetKind;
}

interface PreparedApply {
  readonly proposal: ExcelSpreadsheetProposal;
  readonly target: SpreadsheetApplyTarget;
}

interface SpreadsheetApplyControlsProps {
  readonly pipeline: SpreadsheetApplyPipeline;
  readonly proposal: ExcelSpreadsheetProposal;
  readonly revalidate: SpreadsheetProposalRevalidation;
  readonly targetRegistry: SpreadsheetApplyTargetRegistry;
}

function ApplyResultMessage({
  feedback,
  targetRegistry,
}: Readonly<{
  feedback: ApplyFeedback | null;
  targetRegistry: SpreadsheetApplyTargetRegistry;
}>) {
  const { t } = useTranslation("excel");
  if (!feedback?.result) return null;
  const { result, targetKind } = feedback;
  const presentation = targetRegistry[targetKind].presentation;
  return (
    <p
      className={result.ok ? "text-xs" : "text-xs text-destructive"}
      data-testid="excel-proposal-result"
      aria-live="polite"
    >
      {result.ok ? (
        <>
          {t(presentation.successKey)}{" "}
          <strong>{result[presentation.successValue]}</strong>
        </>
      ) : (
        t(
          presentation.errorKeys?.[result.code] ??
            ERROR_TRANSLATIONS[result.code],
        )
      )}
    </p>
  );
}

function ConfirmationActions({
  onApply,
  onCancel,
  presentation,
}: Readonly<{
  onApply: () => void;
  onCancel: () => void;
  presentation: SpreadsheetApplyTargetDefinition["presentation"];
}>) {
  const { t } = useTranslation("excel");
  return (
    <div className="flex items-center justify-end gap-2">
      <Button
        data-testid="excel-proposal-cancel"
        onClick={onCancel}
        size="sm"
        variant="outline"
      >
        {t("spreadsheetProposal.apply.cancel")}
      </Button>
      <Button data-testid="excel-proposal-confirm" onClick={onApply} size="sm">
        {t(presentation.confirmButtonKey)}
      </Button>
    </div>
  );
}

function ApplyConfirmation({
  target,
  targetRegistry,
  onApply,
  onCancel,
}: Readonly<{
  target: SpreadsheetApplyTarget;
  targetRegistry: SpreadsheetApplyTargetRegistry;
  onApply: () => void;
  onCancel: () => void;
}>) {
  const { t } = useTranslation("excel");
  const presentation = targetRegistry[target.kind].presentation;
  const detail =
    presentation.confirmationDetail === "address" && "address" in target
      ? target.address
      : null;
  const details =
    "confirmationDetails" in target ? target.confirmationDetails : [];
  return (
    <div
      aria-label={t(presentation.confirmTitleKey)}
      className="space-y-2 border-t pt-3"
      data-testid="excel-proposal-confirmation"
      role="group"
    >
      <div className="space-y-1">
        <p className="text-sm font-medium">{t(presentation.confirmTitleKey)}</p>
        <p className="text-xs text-muted-foreground">
          {t(presentation.confirmDescriptionKey)}
        </p>
        <ConfirmationDetails detail={detail} details={details} />
      </div>
      <ConfirmationActions
        onApply={onApply}
        onCancel={onCancel}
        presentation={presentation}
      />
    </div>
  );
}

function ConfirmationDetails({
  detail,
  details,
}: Readonly<{
  detail: string | null;
  details: readonly ApplyConfirmationDetail[];
}>) {
  const { t } = useTranslation("excel");
  return (
    <>
      {detail && (
        <strong
          className="block break-all text-xs"
          data-testid="excel-proposal-target"
        >
          {detail}
        </strong>
      )}
      {details.map((item) => (
        <p
          className="text-xs"
          key={`${item.labelKey ?? "detail"}-${item.value}`}
        >
          {item.labelKey && (
            <span className="text-muted-foreground">{t(item.labelKey)} </span>
          )}
          <strong className="break-all">{item.value}</strong>
        </p>
      ))}
    </>
  );
}

function useApplyProposal(
  pipeline: SpreadsheetApplyPipeline,
  revalidate: SpreadsheetProposalRevalidation,
) {
  const [applyingTargetKind, setApplyingTargetKind] =
    useState<TargetKind | null>(null);
  const [feedback, setFeedback] = useState<ApplyFeedback | null>(null);
  const applyLock = useRef(false);
  const apply = async (approved: PreparedApply) => {
    if (applyLock.current) return;
    applyLock.current = true;
    setApplyingTargetKind(approved.target.kind);
    setFeedback(null);
    setFeedback({
      result: await pipeline.apply(
        approved.proposal,
        approved.target,
        revalidate,
      ),
      targetKind: approved.target.kind,
    });
    setApplyingTargetKind(null);
    applyLock.current = false;
  };
  const clearFeedback = () => setFeedback(null);
  const showError = (code: SpreadsheetApplyErrorCode, targetKind: TargetKind) =>
    setFeedback({ result: { ok: false, code }, targetKind });
  return { apply, applyingTargetKind, clearFeedback, feedback, showError };
}

function useProposalConfirmation(onConfirm: (approved: PreparedApply) => void) {
  const [approved, setApproved] = useState<PreparedApply | null>(null);
  const open = (prepared: PreparedApply) => setApproved(prepared);
  const cancel = () => setApproved(null);
  const confirm = () => {
    if (!approved) return;
    setApproved(null);
    onConfirm(approved);
  };
  return { approved, cancel, confirm, open };
}

function ApplyTargetButtons({
  applyingTargetKind,
  preparingTargetKind,
  proposal,
  targetRegistry,
  onPrepare,
}: Readonly<{
  applyingTargetKind: TargetKind | null;
  preparingTargetKind: TargetKind | null;
  proposal: ExcelSpreadsheetProposal;
  targetRegistry: SpreadsheetApplyTargetRegistry;
  onPrepare: (definition: SpreadsheetApplyTargetDefinition) => void;
}>) {
  const { t } = useTranslation("excel");
  const disabled = applyingTargetKind !== null || preparingTargetKind !== null;
  return (
    <div className="grid gap-2">
      {Object.values(targetRegistry)
        .filter((definition) => definition.strategy.isAvailable(proposal))
        .map((definition) => {
          const { presentation } = definition;
          const labelKey = targetButtonKey(
            definition,
            applyingTargetKind,
            preparingTargetKind,
          );
          return (
            <Button
              data-testid={presentation.testId}
              disabled={disabled}
              key={definition.kind}
              onClick={() => onPrepare(definition)}
              size="sm"
              variant={
                presentation.emphasis === "secondary" ? "outline" : "default"
              }
            >
              {t(labelKey)}
            </Button>
          );
        })}
    </div>
  );
}

function targetButtonKey(
  definition: SpreadsheetApplyTargetDefinition,
  applyingTargetKind: TargetKind | null,
  preparingTargetKind: TargetKind | null,
): string {
  if (applyingTargetKind === definition.kind) {
    return definition.presentation.applyingKey;
  }
  return preparingTargetKind === definition.kind
    ? definition.presentation.preparingKey
    : definition.presentation.buttonKey;
}

interface TargetPreparationParams {
  readonly proposal: ExcelSpreadsheetProposal;
  readonly applyingTargetKind: TargetKind | null;
  readonly clearFeedback: () => void;
  readonly onPrepared: (prepared: PreparedApply) => void;
  readonly showError: (
    code: SpreadsheetApplyErrorCode,
    targetKind: TargetKind,
  ) => void;
}

async function awaitPreparedTarget(
  kind: TargetKind,
  pending: Promise<
    Awaited<ReturnType<SpreadsheetApplyTargetDefinition["strategy"]["prepare"]>>
  >,
  setPreparing: (kind: TargetKind | null) => void,
) {
  setPreparing(kind);
  try {
    return await pending;
  } finally {
    setPreparing(null);
  }
}

function useTargetPreparation({
  proposal,
  applyingTargetKind,
  clearFeedback,
  onPrepared,
  showError,
}: TargetPreparationParams) {
  const [preparingTargetKind, setPreparingTargetKind] =
    useState<TargetKind | null>(null);
  const prepareTarget = async (
    definition: SpreadsheetApplyTargetDefinition,
  ) => {
    if (preparingTargetKind || applyingTargetKind) return;
    clearFeedback();
    try {
      const result = await awaitPreparedTarget(
        definition.kind,
        definition.strategy.prepare(proposal),
        setPreparingTargetKind,
      );
      if (result.ok) {
        onPrepared({ proposal, target: result.target });
      } else {
        showError(result.code, definition.kind);
      }
    } catch {
      showError("target_unavailable", definition.kind);
    }
  };
  return { prepareTarget, preparingTargetKind };
}

export function SpreadsheetApplyControls({
  pipeline,
  proposal,
  revalidate,
  targetRegistry,
}: SpreadsheetApplyControlsProps) {
  const { apply, applyingTargetKind, clearFeedback, feedback, showError } =
    useApplyProposal(pipeline, revalidate);
  const confirmation = useProposalConfirmation((approved) => {
    void apply(approved);
  });
  const { prepareTarget, preparingTargetKind } = useTargetPreparation({
    proposal,
    applyingTargetKind,
    clearFeedback,
    onPrepared: confirmation.open,
    showError,
  });
  return (
    <div className="space-y-2">
      {confirmation.approved ? (
        <ApplyConfirmation
          target={confirmation.approved.target}
          targetRegistry={targetRegistry}
          onApply={confirmation.confirm}
          onCancel={confirmation.cancel}
        />
      ) : (
        <ApplyTargetButtons
          applyingTargetKind={applyingTargetKind}
          preparingTargetKind={preparingTargetKind}
          proposal={proposal}
          targetRegistry={targetRegistry}
          onPrepare={(definition) => void prepareTarget(definition)}
        />
      )}
      <ApplyResultMessage feedback={feedback} targetRegistry={targetRegistry} />
    </div>
  );
}
