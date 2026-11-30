import { useTranslation } from "react-i18next";
import { useArtifactsControllerFindOne } from "@ayunis/api-client/endpoints";
import type { ToolCardProps } from "@ayunis/chat/tool-cards";
import { Badge } from "@ayunis/ui/components/badge";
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
import {
  artifactIdFromSpreadsheetResult,
  createExcelSpreadsheetProposal,
  type ExcelSpreadsheetProposal,
} from "@/features/spreadsheet-proposal/model/spreadsheet-proposal";

export type SpreadsheetProposalCardProps = ToolCardProps;

type ProposalStatusKey = "generating" | "loading" | "unavailable";
type ProposalViewState =
  | { readonly status: ProposalStatusKey }
  | { readonly status: "ready"; readonly proposal: ExcelSpreadsheetProposal };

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

function ProposalDetails({
  proposal,
}: Readonly<{ proposal: ExcelSpreadsheetProposal }>) {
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
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function queryStatus(input: {
  readonly isStreaming: boolean;
  readonly hasError: boolean;
  readonly isPending: boolean;
  readonly canLoad: boolean;
}): ProposalStatusKey | null {
  if (input.isStreaming) return "generating";
  if (!input.canLoad) return "unavailable";
  if (input.hasError) return "unavailable";
  if (input.isPending) return "loading";
  return null;
}

function proposalResultState(
  result: ReturnType<typeof createExcelSpreadsheetProposal>,
): ProposalViewState {
  return result.ok
    ? { status: "ready", proposal: result.proposal }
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
    isPending: artifact.isPending,
    canLoad,
  });
  if (status) return { status };
  if (!artifact.data) return { status: "unavailable" };
  const proposal = createExcelSpreadsheetProposal(
    artifact.data,
    props.threadId ?? "",
  );
  return proposalResultState(proposal);
}

export function SpreadsheetProposalCard(props: SpreadsheetProposalCardProps) {
  const { t } = useTranslation("excel");
  const state = useProposalState(props);
  return state.status === "ready" ? (
    <ProposalDetails proposal={state.proposal} />
  ) : (
    <ProposalStatus text={t(STATUS_TRANSLATIONS[state.status])} />
  );
}
