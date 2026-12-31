import { hasUsableContent } from 'src/domain/sources/domain/source-availability';
import { SourceStatus } from 'src/domain/sources/domain/source-status.enum';
import { RecordingStatus } from './recording-status.enum';
import type { RecordingSummary } from './recording-summary.entity';

interface UploadedAudio {
  sourceStatus: SourceStatus;
}

export function isTranscribed(
  audio: UploadedAudio | null | undefined,
): boolean {
  return !!audio && hasUsableContent(audio.sourceStatus);
}

export function recordingStatusOf({
  audio,
  summaries,
}: {
  audio: UploadedAudio | null;
  summaries: RecordingSummary[];
}): RecordingStatus {
  if (!audio) return RecordingStatus.UPLOADING;
  if (isTranscribed(audio)) {
    return summaries.some((summary) => summary.isInProgress)
      ? RecordingStatus.SUMMARIZING
      : RecordingStatus.READY;
  }
  return audio.sourceStatus === SourceStatus.FAILED
    ? RecordingStatus.FAILED
    : RecordingStatus.TRANSCRIBING;
}
