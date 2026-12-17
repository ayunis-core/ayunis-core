import { useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import { CardAction } from '@ayunis/ui/components/card';
import type {
  RecordingResponseDto,
  RecordingSummaryStateDto,
} from '@ayunis/api-client/schemas';
import {
  useDeleteRecordingSummary,
  useRecordingSummary,
  useRetryRecordingSummary,
} from '@/pages/recording/api';
import { recordingSummaryName } from '@/pages/recording/lib/recording-summary-templates';
import { useConfirmation } from '@/widgets/confirmation-modal';
import { EditRecordingSummaryDialog } from './EditRecordingSummaryDialog';
import { RecordingSummaryCopyButton } from './RecordingSummaryCopyButton';
import { RecordingSummaryDownloadMenu } from './RecordingSummaryDownloadMenu';

/** What can be done with the set of minutes shown. */
export function RecordingSummaryActions({
  recording,
  summary,
  canManage,
  renderedRef,
}: Readonly<{
  recording: RecordingResponseDto;
  summary: RecordingSummaryStateDto;
  canManage: boolean;
  renderedRef: RefObject<HTMLDivElement | null>;
}>) {
  const ready = summary.status === 'ready';
  return (
    <CardAction className="flex gap-2">
      {summary.status === 'failed' && canManage ? (
        <RetryButton recordingId={recording.id} summaryId={summary.id} />
      ) : null}
      {ready && canManage ? (
        <EditButton recordingId={recording.id} summaryId={summary.id} />
      ) : null}
      {ready ? (
        <>
          <RecordingSummaryCopyButton
            recordingId={recording.id}
            summaryId={summary.id}
            renderedRef={renderedRef}
          />
          <RecordingSummaryDownloadMenu
            recordingId={recording.id}
            summaryId={summary.id}
            recordingName={recording.name}
          />
        </>
      ) : null}
      {canManage ? (
        <DeleteButton recordingId={recording.id} summary={summary} />
      ) : null}
    </CardAction>
  );
}

function RetryButton({
  recordingId,
  summaryId,
}: Readonly<{ recordingId: string; summaryId: string }>) {
  const { t } = useTranslation('recordings');
  const retry = useRetryRecordingSummary(recordingId, summaryId);
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => retry.mutate()}
      disabled={retry.isPending}
      data-testid="recording-summary-retry"
    >
      {retry.isPending ? <Loader2 className="animate-spin" /> : <RotateCcw />}
      {t('detail.summary.retry')}
    </Button>
  );
}

function EditButton({
  recordingId,
  summaryId,
}: Readonly<{ recordingId: string; summaryId: string }>) {
  const { t } = useTranslation('recordings');
  const [open, setOpen] = useState(false);
  const { content } = useRecordingSummary(recordingId, summaryId, true);
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        disabled={content === undefined}
        data-testid="recording-summary-edit"
      >
        <Pencil />
        {t('detail.summary.edit.action')}
      </Button>
      <EditRecordingSummaryDialog
        recordingId={recordingId}
        summaryId={summaryId}
        content={content ?? ''}
        open={open}
        onOpenChange={setOpen}
      />
    </>
  );
}

function DeleteButton({
  recordingId,
  summary,
}: Readonly<{ recordingId: string; summary: RecordingSummaryStateDto }>) {
  const { t } = useTranslation('recordings');
  const { confirm } = useConfirmation();
  const deleteSummary = useDeleteRecordingSummary(recordingId);
  const handleDelete = () =>
    confirm({
      title: t('detail.summary.delete.title'),
      description: t('detail.summary.delete.description', {
        name: recordingSummaryName(summary, t),
      }),
      confirmText: t('detail.summary.delete.confirm'),
      cancelText: t('detail.summary.delete.cancel'),
      variant: 'destructive',
      onConfirm: () => deleteSummary.mutate(summary.id),
    });
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleDelete}
      disabled={deleteSummary.isPending}
      data-testid="recording-summary-delete"
    >
      {deleteSummary.isPending ? (
        <Loader2 className="animate-spin" />
      ) : (
        <Trash2 />
      )}
      {t('detail.summary.delete.action')}
    </Button>
  );
}
