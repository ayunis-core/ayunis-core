import {
  getReleaseNotesControllerFindAllQueryKey,
  useReleaseNotesControllerFindAll,
} from '@/shared/api/endpoints';
import type { ReleaseNoteResponseDto } from '@/shared/api/schemas';

export function useReleaseNotes(initialData: ReleaseNoteResponseDto[]) {
  const { data } = useReleaseNotesControllerFindAll({
    query: {
      queryKey: getReleaseNotesControllerFindAllQueryKey(),
      initialData,
    },
  });
  return { releaseNotes: data };
}
