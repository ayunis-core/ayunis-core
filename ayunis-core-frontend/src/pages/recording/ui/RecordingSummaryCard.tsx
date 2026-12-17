import { useRef, type ReactNode, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Loader2, Plus } from 'lucide-react';
import { Alert, AlertDescription } from '@ayunis/ui/components/alert';
import { Button } from '@ayunis/ui/components/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@ayunis/ui/components/dropdown-menu';
import {
  Card,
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
  useAddRecordingSummary,
  useRecordingSummary,
} from '@/pages/recording/api';
import { getRecordingSummaryFailureReason } from '@/pages/recording/lib/recording-summary-failure';
import {
  RecordingAudioEmpty,
  type RecordingAudioUpload,
} from './RecordingAudioEmpty';
import { RecordingSpeakers } from './RecordingSpeakers';
import { RecordingSummaryActions } from './RecordingSummaryActions';
import { RecordingSummarySwitcher } from './RecordingSummarySwitcher';
import { RecordingSummaryTemplateItems } from './RecordingSummaryTemplateItems';
import { RecordingTranscriptionState } from './RecordingTranscriptionState';

/**
 * One of the recording's sets of minutes, chosen in the switcher, or why
 * there are none.
 */
export function RecordingSummaryCard({
  recording,
  canManage,
  audioUpload,
  selectedSummaryId,
  onSelectSummary,
}: Readonly<{
  recording: RecordingResponseDto;
  canManage: boolean;
  audioUpload: RecordingAudioUpload;
  selectedSummaryId: string | undefined;
  onSelectSummary: (summaryId: string) => void;
}>) {
  const { t } = useTranslation('recordings');
  const { summaries } = recording;
  const summary =
    summaries.find(({ id }) => id === selectedSummaryId) ?? summaries.at(0);
  const renderedRef = useRef<HTMLDivElement>(null);
  const add = useAddRecordingSummary(recording.id, onSelectSummary);
  const transcribed =
    recording.status === 'ready' || recording.status === 'summarizing';
  const addItems =
    canManage && transcribed && !add.isPending ? (
      <RecordingSummaryTemplateItems
        recording={recording}
        onAdd={(templateId) => add.mutate(templateId)}
      />
    ) : undefined;

  return (
    <Card
      className="min-h-0"
      data-testid="recording-summary-card"
      data-summary-id={summary?.id}
      data-summary-status={summary?.status}
    >
      <CardHeader>
        {summary ? (
          <>
            <CardTitle>
              <RecordingSummarySwitcher
                summaries={summaries}
                selected={summary}
                onSelect={onSelectSummary}
                addItems={addItems}
              />
            </CardTitle>
            <RecordingSummaryActions
              recording={recording}
              summary={summary}
              canManage={canManage}
              renderedRef={renderedRef}
            />
          </>
        ) : (
          <CardTitle>{t('detail.summary.title')}</CardTitle>
        )}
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
            key={summary.id}
            recordingId={recording.id}
            summary={summary}
            canManage={canManage}
            renderedRef={renderedRef}
          />
        ) : null}
        {!summary && transcribed ? (
          <NoSummary addItems={addItems} isAdding={add.isPending} />
        ) : null}
        {summary ? null : <RecordingTranscriptionState recording={recording} />}
      </CardContent>
    </Card>
  );
}

function NoSummary({
  addItems,
  isAdding,
}: Readonly<{ addItems?: ReactNode; isAdding: boolean }>) {
  const { t } = useTranslation('recordings');
  return (
    <div
      className="flex flex-col items-start gap-3"
      data-testid="recording-summary-empty"
    >
      <p className="text-sm text-muted-foreground">
        {t('detail.summary.empty')}
      </p>
      {addItems || isAdding ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              disabled={isAdding}
              data-testid="recording-summary-add"
            >
              {isAdding ? <Loader2 className="animate-spin" /> : <Plus />}
              {t('detail.summary.add.action')}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            className="max-h-80 overflow-y-auto"
          >
            {addItems}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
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
