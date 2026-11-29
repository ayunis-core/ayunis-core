import { useEffect } from 'react';
import {
  getReleaseKeynotesControllerFindStateQueryKey,
  useOnboardingControllerGetOnboarding,
  useReleaseKeynotesControllerFindState,
} from '@ayunis/api-client/endpoints';
import { useIsFeatureEnabled } from '@/features/feature-toggles';
import { RELEASE_KEYNOTES } from '@/widgets/release-keynote/config/keynotes';
import { pickDueKeynote } from '@/widgets/release-keynote/lib/pickDueKeynote';
import type { ReleaseKeynote } from '@/widgets/release-keynote/model/release-keynote';
import { settleKeynoteSession } from '@/widgets/release-keynote/model/keynoteSession';

/**
 * The keynote to play right away, decided once per sign-in after the welcome
 * video, like the product update announcement it takes precedence over.
 */
export function useDueReleaseKeynote(): ReleaseKeynote | null {
  const enabled = useIsFeatureEnabled('releaseKeynotesEnabled');
  const { data: onboarding, isError: onboardingFailed } =
    useOnboardingControllerGetOnboarding();
  // Without onboarding the welcome video does not show, so it is no reason to wait.
  const welcomeVideoSeen = onboarding
    ? Boolean(onboarding.welcomeVideoSeenAt)
    : onboardingFailed;

  const { data: state, isError } = useReleaseKeynotesControllerFindState({
    query: {
      queryKey: getReleaseKeynotesControllerFindStateQueryKey(),
      enabled: enabled && welcomeVideoSeen,
      staleTime: Infinity,
      refetchOnWindowFocus: false,
    },
  });
  const due = state ? pickDueKeynote(RELEASE_KEYNOTES, state) : null;

  const settled = !enabled || isError || state !== undefined;
  useEffect(() => {
    if (settled && !due) settleKeynoteSession('none');
  }, [settled, due]);

  return due;
}
