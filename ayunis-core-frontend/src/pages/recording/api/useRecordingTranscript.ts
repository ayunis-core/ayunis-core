import { useRecordingsControllerTranscript } from '@/shared/api/endpoints';
import type {
  RecordingSpeakerDto,
  RecordingTranscriptTurnDto,
} from '@/shared/api/schemas';

const NO_SPEAKERS: RecordingSpeakerDto[] = [];

export function useRecordingTranscript(
  recordingId: string,
  isTranscribed: boolean,
): {
  turns: RecordingTranscriptTurnDto[];
  speakers: RecordingSpeakerDto[];
  isLoading: boolean;
} {
  const { data, isLoading } = useRecordingsControllerTranscript(recordingId, {
    query: { enabled: isTranscribed },
  });
  return {
    turns: data?.turns ?? [],
    speakers: data?.speakers ?? NO_SPEAKERS,
    isLoading: isTranscribed && isLoading,
  };
}
