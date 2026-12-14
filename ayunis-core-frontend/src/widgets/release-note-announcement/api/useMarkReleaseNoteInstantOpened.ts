import { useMutation } from '@tanstack/react-query';
import { releaseNotesControllerMarkInstantOpened } from '@ayunis/api-client/endpoints';

/**
 * Runs when the update opens right away, not on a user action, so a failure
 * stays silent: the update then simply opens again at the next sign-in.
 */
export function useMarkReleaseNoteInstantOpened() {
  return useMutation({
    mutationFn: (releaseNoteId: string) =>
      releaseNotesControllerMarkInstantOpened(releaseNoteId),
  });
}
