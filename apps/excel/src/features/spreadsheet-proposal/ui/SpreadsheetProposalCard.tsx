import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useArtifactsControllerFindOne } from "@ayunis/api-client/endpoints";
import type { ToolCardProps } from "@ayunis/chat/tool-cards";
import { Badge } from "@ayunis/ui/components/badge";
import { Button } from "@ayunis/ui/components/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@ayunis/ui/components/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@ayunis/ui/components/table";
import type {
  SpreadsheetApplyPipeline,
  SpreadsheetApplyResult,
  SpreadsheetProposalRevalidation,
} from "@/features/spreadsheet-apply/model/apply-pipeline";
import {
  artifactIdFromSpreadsheetResult,
  createExcelSpreadsheetProposal,
  type ExcelSpreadsheetProposal,
} from "@/features/spreadsheet-proposal/model/spreadsheet-proposal";

export interface SpreadsheetProposalCardProps extends ToolCardProps {
  readonly applyPipeline: SpreadsheetApplyPipeline;
}

type ProposalStatusKey = "generating" | "loading" | "unavailable";
type ProposalViewState =
  | { readonly status: ProposalStatusKey }
  | {
      readonly status: "ready";
      readonly proposal: ExcelSpreadsheetProposal;
      readonly revalidate: SpreadsheetProposalRevalidation;
    };

const STATUS_TRANSLATIONS = {
  generating: "spreadsheetProposal.generating",
  loading: "spreadsheetProposal.loading",
  unavailable: "spreadsheetProposal.unavailable",
} as const;

function ProposalStatus({ text }: Readonly<{ text: string }>) {
  return (
    <div className="my-2">
      <Card data-testid="excel-proposal-status">
        <CardContent>
          <p className="text-sm text-muted-foreground">{text}</p>
        </CardContent>
      </Card>
    </div>
  );
}

function SpreadsheetPreview({
  proposal,
}: Readonly<{ proposal: ExcelSpreadsheetProposal }>) {
  const { t } = useTranslation("excel");
  const { preview } = proposal;
  return (
    <div className="rounded-md border">
      <Table
        aria-label={t("spreadsheetProposal.previewCaption", {
          title: proposal.title,
        })}
      >
        <TableHeader>
          <TableRow>
            {preview.columns.map((column, index) => (
              <TableHead key={`${column}-${index}`}>
                <span className="block max-w-40 truncate">{column}</span>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {preview.rows.map((row, rowIndex) => (
            <TableRow key={rowIndex}>
              {row.map((cell, columnIndex) => (
                <TableCell key={columnIndex}>
                  <span className="block max-w-40 truncate">{cell ?? ""}</span>
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function PreviewRemainder({
  proposal,
}: Readonly<{ proposal: ExcelSpreadsheetProposal }>) {
  const { t } = useTranslation("excel");
  const { hiddenRows, hiddenColumns } = proposal.preview;
  if (hiddenRows === 0 && hiddenColumns === 0) return null;
  return (
    <p className="text-xs text-muted-foreground">
      {t("spreadsheetProposal.previewRemainder", { hiddenRows, hiddenColumns })}
    </p>
  );
}

const ERROR_TRANSLATIONS = {
  proposal_changed: "spreadsheetProposal.apply.error.changed",
  proposal_unavailable: "spreadsheetProposal.apply.error.unavailable",
  write_failed: "spreadsheetProposal.apply.error.writeFailed",
  cleanup_failed: "spreadsheetProposal.apply.error.cleanupFailed",
} as const;

function ApplyResultMessage({
  result,
}: Readonly<{ result: SpreadsheetApplyResult | null }>) {
  const { t } = useTranslation("excel");
  if (!result) return null;
  return (
    <p
      className={result.ok ? "text-xs" : "text-xs text-destructive"}
      data-testid="excel-proposal-result"
      aria-live="polite"
    >
      {result.ok ? (
        <>
          {t("spreadsheetProposal.apply.success")}{" "}
          <strong>{result.worksheetName}</strong>
        </>
      ) : (
        t(ERROR_TRANSLATIONS[result.code])
      )}
    </p>
  );
}

function ApplyConfirmation({
  onApply,
  onCancel,
}: Readonly<{
  onApply: () => void;
  onCancel: () => void;
}>) {
  const { t } = useTranslation("excel");
  return (
    <div
      aria-label={t("spreadsheetProposal.apply.confirmTitle")}
      className="space-y-2 border-t pt-3"
      data-testid="excel-proposal-confirmation"
      role="group"
    >
      <div className="space-y-1">
        <p className="text-sm font-medium">
          {t("spreadsheetProposal.apply.confirmTitle")}
        </p>
        <p className="text-xs text-muted-foreground">
          {t("spreadsheetProposal.apply.confirmDescription")}
        </p>
      </div>
      <div className="flex items-center justify-end gap-2">
        <Button
          data-testid="excel-proposal-cancel"
          onClick={onCancel}
          size="sm"
          variant="outline"
        >
          {t("spreadsheetProposal.apply.cancel")}
        </Button>
        <Button
          data-testid="excel-proposal-confirm"
          onClick={onApply}
          size="sm"
        >
          {t("spreadsheetProposal.apply.confirm")}
        </Button>
      </div>
    </div>
  );
}

function useApplyProposal(
  pipeline: SpreadsheetApplyPipeline,
  revalidate: SpreadsheetProposalRevalidation,
) {
  const [isApplying, setIsApplying] = useState(false);
  const [result, setResult] = useState<SpreadsheetApplyResult | null>(null);
  const applyLock = useRef(false);
  const apply = async (approved: ExcelSpreadsheetProposal) => {
    if (applyLock.current) return;
    applyLock.current = true;
    setIsApplying(true);
    setResult(null);
    setResult(await pipeline.apply(approved, revalidate));
    setIsApplying(false);
    applyLock.current = false;
  };
  return { apply, isApplying, result };
}

function useProposalConfirmation(
  proposal: ExcelSpreadsheetProposal,
  onConfirm: (approved: ExcelSpreadsheetProposal) => void,
) {
  const [approved, setApproved] = useState<ExcelSpreadsheetProposal | null>(
    null,
  );
  const open = () => setApproved(proposal);
  const cancel = () => setApproved(null);
  const confirm = () => {
    if (!approved) return;
    setApproved(null);
    onConfirm(approved);
  };
  return { cancel, confirm, isConfirming: approved !== null, open };
}

function ApplyControls({
  pipeline,
  proposal,
  revalidate,
}: Readonly<{
  pipeline: SpreadsheetApplyPipeline;
  proposal: ExcelSpreadsheetProposal;
  revalidate: SpreadsheetProposalRevalidation;
}>) {
  const { t } = useTranslation("excel");
  const { apply, isApplying, result } = useApplyProposal(pipeline, revalidate);
  const confirmation = useProposalConfirmation(proposal, (approved) => {
    void apply(approved);
  });
  return (
    <div className="space-y-2">
      {confirmation.isConfirming ? (
        <ApplyConfirmation
          onApply={confirmation.confirm}
          onCancel={confirmation.cancel}
        />
      ) : (
        <Button
          className="w-full"
          data-testid="excel-proposal-apply"
          disabled={isApplying}
          onClick={confirmation.open}
          size="sm"
        >
          {t(
            isApplying
              ? "spreadsheetProposal.apply.applying"
              : "spreadsheetProposal.apply.button",
          )}
        </Button>
      )}
      <ApplyResultMessage result={result} />
    </div>
  );
}

function ProposalDetails({
  pipeline,
  proposal,
  revalidate,
}: Readonly<{
  pipeline: SpreadsheetApplyPipeline;
  proposal: ExcelSpreadsheetProposal;
  revalidate: SpreadsheetProposalRevalidation;
}>) {
  const { t } = useTranslation("excel");
  return (
    <div className="my-2 min-w-0">
      <Card data-testid="excel-spreadsheet-proposal">
        <CardHeader>
          <CardTitle>
            <span className="wrap-anywhere">{proposal.title}</span>
          </CardTitle>
          <CardDescription>{t("spreadsheetProposal.target")}</CardDescription>
          <CardAction>
            <Badge variant="secondary">{t("spreadsheetProposal.badge")}</Badge>
          </CardAction>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">
                {t("spreadsheetProposal.dimensions", proposal.shape)}
              </Badge>
              {proposal.hasFormulas && (
                <Badge variant="outline">
                  {t("spreadsheetProposal.formulas")}
                </Badge>
              )}
            </div>
            <SpreadsheetPreview proposal={proposal} />
            <PreviewRemainder proposal={proposal} />
            <p className="text-xs text-muted-foreground">
              {t("spreadsheetProposal.noChanges")}
            </p>
            <ApplyControls
              pipeline={pipeline}
              proposal={proposal}
              revalidate={revalidate}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function queryStatus(input: {
  readonly isStreaming: boolean;
  readonly hasError: boolean;
  readonly hasData: boolean;
  readonly isPending: boolean;
  readonly canLoad: boolean;
}): ProposalStatusKey | null {
  if (input.isStreaming) return "generating";
  if (!input.canLoad) return "unavailable";
  if (input.hasData) return null;
  if (input.hasError) return "unavailable";
  if (input.isPending) return "loading";
  return "unavailable";
}

function proposalResultState(
  result: ReturnType<typeof createExcelSpreadsheetProposal>,
  revalidate: SpreadsheetProposalRevalidation,
): ProposalViewState {
  return result.ok
    ? { status: "ready", proposal: result.proposal, revalidate }
    : { status: "unavailable" };
}

function useProposalState(
  props: SpreadsheetProposalCardProps,
): ProposalViewState {
  const artifactId = artifactIdFromSpreadsheetResult(props.result);
  const canLoad = Boolean(!props.isStreaming && props.threadId && artifactId);
  const artifact = useArtifactsControllerFindOne(artifactId ?? "", {
    query: { enabled: canLoad, retry: false },
  });
  const status = queryStatus({
    isStreaming: props.isStreaming,
    hasError: artifact.isError,
    hasData: Boolean(artifact.data),
    isPending: artifact.isPending,
    canLoad,
  });
  if (status) return { status };
  if (!artifact.data) return { status: "unavailable" };
  const proposal = createExcelSpreadsheetProposal(
    artifact.data,
    props.threadId ?? "",
  );
  const revalidate: SpreadsheetProposalRevalidation = async () => {
    const current = await artifact.refetch();
    return !current.isError && current.data
      ? createExcelSpreadsheetProposal(current.data, props.threadId ?? "")
      : { ok: false, reason: "artifact_unavailable" };
  };
  return proposalResultState(proposal, revalidate);
}

export function SpreadsheetProposalCard(props: SpreadsheetProposalCardProps) {
  const { t } = useTranslation("excel");
  const state = useProposalState(props);
  return state.status === "ready" ? (
    <ProposalDetails
      pipeline={props.applyPipeline}
      proposal={state.proposal}
      revalidate={state.revalidate}
    />
  ) : (
    <ProposalStatus text={t(STATUS_TRANSLATIONS[state.status])} />
  );
}
