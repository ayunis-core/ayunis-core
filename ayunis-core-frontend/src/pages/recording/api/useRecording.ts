import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  getRecordingsControllerTranscriptQueryKey,
  useRecordingsControllerFindOne,
} from '@ayunis/api-client/endpoints';
import type { RecordingResponseDto } from '@ayunis/api-client/schemas';
import { recordingRefetchInterval } from '@/pages/recording/lib/recording-polling';

/** The recording as loaded by the route, kept current while it is transcribed. */
export function useRecording(
  loaded: RecordingResponseDto,
): RecordingResponseDto {
  const queryClient = useQueryClient();
  const { data } = useRecordingsControllerFindOne(loaded.id, {
    query: {
      initialData: loaded,
      refetchInterval: (query) =>
        recordingRefetchInterval(query.state.data?.status),
    },
  });

  // The summary job names speakers after the transcript may already be cached.
  const previousStatus = useRef(data.status);
  useEffect(() => {
    if (previousStatus.current === 'summarizing' && data.status === 'ready') {
      void queryClient.invalidateQueries({
        queryKey: getRecordingsControllerTranscriptQueryKey(data.id),
      });
    }
    previousStatus.current = data.status;
  }, [data.id, data.status, queryClient]);

  return data;
}
