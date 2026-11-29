import { useMutation } from '@tanstack/react-query';
import { releaseKeynotesControllerMarkSeen } from '@ayunis/api-client/endpoints';

/**
 * Runs as soon as a keynote plays, not on a user action, so a failure stays
 * silent: the keynote simply plays again at the next sign-in. The state query
 * is left alone, or the keynote would vanish while it plays.
 */
export function useMarkKeynoteSeen() {
  return useMutation({
    mutationFn: (key: string) => releaseKeynotesControllerMarkSeen(key),
  });
}
