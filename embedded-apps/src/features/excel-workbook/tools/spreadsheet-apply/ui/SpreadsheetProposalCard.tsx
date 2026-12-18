import { useTranslation } from 'react-i18next';
import { useArtifactsControllerFindOne } from '@/shared/api/endpoints';
import type { ToolCardProps } from '@/shared/lib/tool-cards';
import { Badge } from '@ayunis/ui/components/badge';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@ayunis/ui/components/table';
import { SpreadsheetApplyControls } from '@/features/excel-workbook/tools/spreadsheet-apply/ui/SpreadsheetApplyControls';
import type {
  SpreadsheetApplyPipeline,
  SpreadsheetApplyTargetRegistry,
  SpreadsheetProposalRevalidation,
} from '@/features/excel-workbook/tools/spreadsheet-apply/model/apply-pipeline';
import {
  artifactIdFromSpreadsheetResult,
  createExcelSpreadsheetProposal,
  hasWorksheetBoundFormulas,
  type ExcelSpreadsheetProposal,
} from '@/features/excel-workbook/tools/spreadsheet-proposal/model/spreadsheet-proposal';

export interface SpreadsheetProposalCardProps extends ToolCardProps {
  readonly applyPipeline: SpreadsheetApplyPipeline;
  readonly targetRegistry: SpreadsheetApplyTargetRegistry;
}

type ProposalStatusKey =
  'generating' | 'loading' | 'unavailable' | 'unsafeFormula';
type ProposalViewState =
  | { readonly status: ProposalStatusKey }
  | {
      readonly status: 'ready';
      readonly proposal: ExcelSpreadsheetProposal;
      readonly revalidate: SpreadsheetProposalRevalidation;
    };

const STATUS_TRANSLATIONS = {
  generating: 'spreadsheetProposal.generating',
  loading: 'spreadsheetProposal.loading',
  unavailable: 'spreadsheetProposal.unavailable',
  unsafeFormula: 'spreadsheetProposal.unsafeFormula',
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
  const { t } = useTranslation('excel');
  const { preview } = proposal;
  return (
    <div className="rounded-md border">
      <Table
        aria-label={t('spreadsheetProposal.previewCaption', {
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
                  <span className="block max-w-40 truncate">
                    {typeof cell === 'boolean'
                      ? String(cell).toUpperCase()
                      : cell}
                  </span>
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
  const { t } = useTranslation('excel');
  const { hiddenRows, hiddenColumns } = proposal.preview;
  if (hiddenRows === 0 && hiddenColumns === 0) return null;
  return (
    <p className="text-xs text-muted-foreground">
      {t('spreadsheetProposal.previewRemainder', { hiddenRows, hiddenColumns })}
    </p>
  );
}

function ProposalHeader({
  proposal,
}: Readonly<{ proposal: ExcelSpreadsheetProposal }>) {
  const { t } = useTranslation('excel');
  return (
    <CardHeader>
      <CardTitle>
        <span className="wrap-anywhere">{proposal.title}</span>
      </CardTitle>
      <CardDescription>
        {t(
          hasWorksheetBoundFormulas(proposal)
            ? 'spreadsheetProposal.sourceFormulaTarget'
            : 'spreadsheetProposal.target',
        )}
      </CardDescription>
      <CardAction>
        <Badge variant="secondary">{t('spreadsheetProposal.badge')}</Badge>
      </CardAction>
    </CardHeader>
  );
}

function ProposalDetails({
  pipeline,
  proposal,
  revalidate,
  targetRegistry,
}: Readonly<{
  pipeline: SpreadsheetApplyPipeline;
  proposal: ExcelSpreadsheetProposal;
  revalidate: SpreadsheetProposalRevalidation;
  targetRegistry: SpreadsheetApplyTargetRegistry;
}>) {
  const { t } = useTranslation('excel');
  return (
    <div className="my-2 min-w-0">
      <Card data-testid="excel-spreadsheet-proposal">
        <ProposalHeader proposal={proposal} />
        <CardContent>
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">
                {t('spreadsheetProposal.dimensions', proposal.shape)}
              </Badge>
              {proposal.hasFormulas && (
                <Badge variant="outline">
                  {t('spreadsheetProposal.formulas')}
                </Badge>
              )}
            </div>
            <SpreadsheetApplyControls
              proposalPreview={
                <>
                  <SpreadsheetPreview proposal={proposal} />
                  <PreviewRemainder proposal={proposal} />
                  <p className="text-xs text-muted-foreground">
                    {t('spreadsheetProposal.noChanges')}
                  </p>
                </>
              }
              pipeline={pipeline}
              proposal={proposal}
              revalidate={revalidate}
              targetRegistry={targetRegistry}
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
  if (input.isStreaming) return 'generating';
  if (!input.canLoad) return 'unavailable';
  if (input.hasData) return null;
  if (input.hasError) return 'unavailable';
  if (input.isPending) return 'loading';
  return 'unavailable';
}

function proposalResultState(
  result: ReturnType<typeof createExcelSpreadsheetProposal>,
  revalidate: SpreadsheetProposalRevalidation,
): ProposalViewState {
  return result.ok
    ? { status: 'ready', proposal: result.proposal, revalidate }
    : {
        status:
          result.reason === 'unsafe_formula' ? 'unsafeFormula' : 'unavailable',
      };
}

function useProposalState(
  props: SpreadsheetProposalCardProps,
): ProposalViewState {
  const artifactId = artifactIdFromSpreadsheetResult(props.result);
  const sourceSnapshotId =
    typeof props.toolUse.params.source_snapshot_id === 'string'
      ? props.toolUse.params.source_snapshot_id
      : undefined;
  const canLoad = Boolean(!props.isStreaming && props.threadId && artifactId);
  const artifact = useArtifactsControllerFindOne(artifactId ?? '', {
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
  if (!artifact.data) return { status: 'unavailable' };
  const proposal = createExcelSpreadsheetProposal(
    artifact.data,
    props.threadId ?? '',
    sourceSnapshotId,
  );
  const revalidate: SpreadsheetProposalRevalidation = async () => {
    const current = await artifact.refetch();
    return !current.isError && current.data
      ? createExcelSpreadsheetProposal(
          current.data,
          props.threadId ?? '',
          sourceSnapshotId,
        )
      : { ok: false, reason: 'artifact_unavailable' };
  };
  return proposalResultState(proposal, revalidate);
}

export function SpreadsheetProposalCard(props: SpreadsheetProposalCardProps) {
  const { t } = useTranslation('excel');
  const state = useProposalState(props);
  return state.status === 'ready' ? (
    <ProposalDetails
      pipeline={props.applyPipeline}
      proposal={state.proposal}
      revalidate={state.revalidate}
      targetRegistry={props.targetRegistry}
    />
  ) : (
    <ProposalStatus text={t(STATUS_TRANSLATIONS[state.status])} />
  );
}
