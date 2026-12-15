import { useRef, useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Loader2, Pencil, RotateCcw } from 'lucide-react';
import { Alert, AlertDescription } from '@ayunis/ui/components/alert';
import { Button } from '@ayunis/ui/components/button';
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import type {
  RecordingResponseDto,
  RecordingSummaryStateDto,
} from '@ayunis/api-client/schemas';
import { Markdown } from '@/widgets/markdown';
import {
  useRecordingSummary,
  useRetryRecordingSummary,
} from '@/pages/recording/api';
import { getRecordingSummaryFailureReason } from '@/pages/recording/lib/recording-summary-failure';
import {
  RecordingAudioEmpty,
  type RecordingAudioUpload,
} from './RecordingAudioEmpty';
import { EditRecordingSummaryDialog } from './EditRecordingSummaryDialog';
import { RecordingSummaryCopyButton } from './RecordingSummaryCopyButton';
import { RecordingSpeakers } from './RecordingSpeakers';
import { RecordingSummaryDownloadMenu } from './RecordingSummaryDownloadMenu';
import { RecordingTranscriptionState } from './RecordingTranscriptionState';

/**
 * The minutes generated from the transcript with the recording's audio, or
 * why they are missing.
 */
export function RecordingSummaryCard({
  recording,
  canManage,
  audioUpload,
}: Readonly<{
  recording: RecordingResponseDto;
  canManage: boolean;
  audioUpload: RecordingAudioUpload;
}>) {
  const { t } = useTranslation('recordings');
  const summary = recording.summaries.at(0);
  const renderedRef = useRef<HTMLDivElement>(null);

  return (
    <Card
      className="min-h-0"
      data-testid="recording-summary-card"
      data-summary-status={summary?.status}
    >
      <CardHeader>
        <CardTitle>{t('detail.summary.title')}</CardTitle>
        {summary?.status === 'failed' && canManage ? (
          <CardAction>
            <RetryButton recordingId={recording.id} summaryId={summary.id} />
          </CardAction>
        ) : null}
        {summary?.status === 'ready' ? (
          <CardAction className="flex gap-2">
            {canManage ? (
              <EditButton recordingId={recording.id} summaryId={summary.id} />
            ) : null}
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
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent className="min-h-0 overflow-y-auto">
        {recording.status === 'uploading' ? (
          <RecordingAudioEmpty
            canManage={canManage}
            audioUpload={audioUpload}
          />
        ) : null}
        {summary ? (
          <SummaryState
            recordingId={recording.id}
            summary={summary}
            canManage={canManage}
            renderedRef={renderedRef}
          />
        ) : (
          <RecordingTranscriptionState recording={recording} />
        )}
      </CardContent>
    </Card>
  );
}

function SummaryState({
  recordingId,
  summary,
  canManage,
  renderedRef,
}: Readonly<{
  recordingId: string;
  summary: RecordingSummaryStateDto;
  canManage: boolean;
  renderedRef: RefObject<HTMLDivElement | null>;
}>) {
  const { t } = useTranslation('recordings');
  const { content, speakers, isLoading } = useRecordingSummary(
    recordingId,
    summary.id,
    summary.status === 'ready',
  );

  return (
    <>
      {summary.status === 'summarizing' ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          {t('detail.summary.summarizing')}
        </p>
      ) : null}
      {summary.status === 'failed' ? (
        <Alert
          variant="destructive"
          data-testid="recording-summary-failure"
          data-failure-code={summary.failureCode}
        >
          <AlertCircle />
          <AlertDescription>
            {t(
              `detail.summary.failure.${getRecordingSummaryFailureReason(summary.failureCode)}`,
            )}
          </AlertDescription>
        </Alert>
      ) : null}
      {isLoading ? (
        <Loader2 className="size-4 animate-spin text-muted-foreground" />
      ) : null}
      {content ? (
        <RecordingSpeakers
          recordingId={recordingId}
          speakers={speakers}
          canManage={canManage}
        >
          <div ref={renderedRef} data-testid="recording-summary-content">
            <Markdown
              renderImages={false}
              className="text-sm [&>*:first-child]:mt-0!"
            >
              {content}
            </Markdown>
          </div>
        </RecordingSpeakers>
      ) : null}
    </>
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
