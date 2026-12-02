import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@ayunis/ui/components/card';
import type {
  RecordingResponseDto,
  RecordingTranscriptTurnDto,
} from '@ayunis/api-client/schemas';
import { SpeakerName } from '@/widgets/markdown';
import { useRecordingTranscript } from '@/pages/recording/api';
import type { TranscriptTextPart } from '@/pages/recording/lib/transcript-search';
import { useTranscriptSearch } from '@/pages/recording/model/useTranscriptSearch';
import { formatTranscriptTime } from '@/shared/lib/format-transcript-time';
import {
  RecordingAudioEmpty,
  type RecordingAudioUpload,
} from './RecordingAudioEmpty';
import { RecordingSpeakers } from './RecordingSpeakers';
import { RecordingTranscriptionState } from './RecordingTranscriptionState';
import { RecordingTranscriptSearch } from './RecordingTranscriptSearch';

/** Audio upload and transcript of a recording. */
export function RecordingTranscriptCard({
  recording,
  canManage,
  audioUpload,
}: Readonly<{
  recording: RecordingResponseDto;
  canManage: boolean;
  audioUpload: RecordingAudioUpload;
}>) {
  const { t } = useTranslation('recordings');
  const { status } = recording;
  const isTranscribed = status === 'summarizing' || status === 'ready';
  const { turns, speakers, isLoading } = useRecordingTranscript(
    recording.id,
    isTranscribed,
  );
  const texts = useMemo(() => turns.map((turn) => turn.text), [turns]);
  const search = useTranscriptSearch(texts);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    contentRef.current
      ?.querySelector('[data-active-hit]')
      ?.scrollIntoView({ block: 'center' });
  }, [search.active, search.query]);

  return (
    <Card className="min-h-0" data-testid="recording-transcript-card">
      <CardHeader>
        <CardTitle>{t('detail.transcript.title')}</CardTitle>
      </CardHeader>
      {turns.length > 0 ? (
        <div className="px-6">
          <RecordingTranscriptSearch
            query={search.query}
            onQueryChange={search.setQuery}
            total={search.total}
            active={search.active}
            onNext={search.next}
            onPrevious={search.previous}
          />
        </div>
      ) : null}
      <CardContent
        ref={contentRef}
        className="min-h-0 space-y-4 overflow-y-auto"
      >
        {status === 'uploading' ? (
          <RecordingAudioEmpty
            canManage={canManage}
            audioUpload={audioUpload}
          />
        ) : null}
        <RecordingTranscriptionState recording={recording} />
        {isTranscribed && isLoading ? (
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
        ) : null}
        {turns.length > 0 ? (
          <RecordingSpeakers
            recordingId={recording.id}
            speakers={speakers}
            canManage={canManage}
          >
            <TranscriptTurns
              turns={turns}
              parts={search.parts}
              active={search.active}
            />
          </RecordingSpeakers>
        ) : null}
      </CardContent>
    </Card>
  );
}

function TranscriptTurns({
  turns,
  parts,
  active,
}: Readonly<{
  turns: RecordingTranscriptTurnDto[];
  parts: TranscriptTextPart[][];
  active: number | null;
}>) {
  const { t } = useTranslation('recordings');
  return (
    <ol className="space-y-4" data-testid="recording-transcript">
      {turns.map((turn, index) => (
        <li
          key={`${turn.start}-${index}`}
          className="space-y-1"
          data-testid="recording-transcript-turn"
          data-speaker={turn.speakerId}
        >
          <p className="text-xs text-muted-foreground">
            <span
              className="font-medium text-foreground"
              data-testid="recording-transcript-speaker"
            >
              {turn.speakerNumber === undefined ? (
                t('detail.transcript.unknownSpeaker')
              ) : (
                <SpeakerName number={turn.speakerNumber} />
              )}
            </span>{' '}
            <time data-testid="recording-transcript-time">
              {formatTranscriptTime(turn.start)}
            </time>
          </p>
          <p className="text-sm">
            <HighlightedText parts={parts[index] ?? []} active={active} />
          </p>
        </li>
      ))}
    </ol>
  );
}

function HighlightedText({
  parts,
  active,
}: Readonly<{ parts: TranscriptTextPart[]; active: number | null }>) {
  return parts.map((part, index) =>
    part.match === undefined ? (
      part.text
    ) : (
      <mark
        key={`${part.match}-${index}`}
        className="rounded-sm bg-yellow-200 text-inherit data-[active-hit]:bg-orange-300 dark:bg-yellow-500/40 dark:data-[active-hit]:bg-orange-500/70"
        data-active-hit={part.match === active ? '' : undefined}
        data-testid="recording-transcript-hit"
      >
        {part.text}
      </mark>
    ),
  );
}
