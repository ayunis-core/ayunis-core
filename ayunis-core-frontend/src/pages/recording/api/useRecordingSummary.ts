import { useRecordingSummaryControllerSummary } from '@/shared/api/endpoints';
import type { RecordingSpeakerDto } from '@/shared/api/schemas';

const NO_SPEAKERS: RecordingSpeakerDto[] = [];

export function useRecordingSummary(
  recordingId: string,
  summaryId: string,
  isGenerated: boolean,
): {
  content: string | undefined;
  speakers: RecordingSpeakerDto[];
  isLoading: boolean;
} {
  const { data, isLoading } = useRecordingSummaryControllerSummary(
    recordingId,
    summaryId,
    { query: { enabled: isGenerated } },
  );
  return {
    content: data?.content,
    speakers: data?.speakers ?? NO_SPEAKERS,
    isLoading: isGenerated && isLoading,
  };
}
