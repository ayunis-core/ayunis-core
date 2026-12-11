import {
  getReleaseNotesControllerFindOneQueryKey,
  useReleaseNotesControllerFindOne,
} from '@/shared/api/endpoints';
import type { ReleaseNoteResponseDto } from '@/shared/api/schemas';

export function useReleaseNote(initialData: ReleaseNoteResponseDto) {
  const { data } = useReleaseNotesControllerFindOne(initialData.id, {
    query: {
      queryKey: getReleaseNotesControllerFindOneQueryKey(initialData.id),
      initialData,
    },
  });
  return { releaseNote: data };
}
