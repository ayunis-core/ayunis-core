import type { QueryClient } from '@tanstack/react-query';
import {
  getReleaseNotesControllerCountUnreadQueryKey,
  getReleaseNotesControllerFindAllQueryKey,
} from '@/shared/api/endpoints';

/** Refreshes the product updates list and the unread count. */
export function invalidateReleaseNoteQueries(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({
    queryKey: getReleaseNotesControllerFindAllQueryKey(),
  });
  void queryClient.invalidateQueries({
    queryKey: getReleaseNotesControllerCountUnreadQueryKey(),
  });
}
