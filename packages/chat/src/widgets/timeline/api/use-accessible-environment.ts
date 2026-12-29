import { useAccessibleEnvironmentsControllerList } from '@ayunis/api-client/endpoints';
import type { AccessibleEnvironmentResponseDto } from '@ayunis/api-client/schemas';
import type { RequestedEnvironment } from '#/widgets/timeline/lib/requested-environment.ts';

export type AccessibleEnvironmentLookup =
  | { readonly status: 'loading' }
  | {
      readonly status: 'found';
      readonly environment: AccessibleEnvironmentResponseDto;
    }
  | { readonly status: 'unavailable' };

/**
 * The requested remote environment as the user may use it now. Every card
 * reads the list afresh, so an environment assigned or changed minutes ago is
 * judged by its current state; until then the card counts as loading.
 * Unavailable when the user lost access, it was renamed or deleted, it is
 * offline (a run can't attach it then), remote environments are off, or the
 * list could not be loaded.
 */
export function useAccessibleEnvironment(
  requested: RequestedEnvironment | undefined,
): AccessibleEnvironmentLookup {
  const { data, isError, isFetchedAfterMount } =
    useAccessibleEnvironmentsControllerList({
      query: {
        enabled: requested !== undefined,
        retry: false,
        staleTime: 0,
        refetchOnMount: 'always',
      },
    });
  if (requested === undefined) return { status: 'unavailable' };
  // Before the error check: an earlier mount's failure stays on the query
  // until this mount's fetch settles.
  if (!isFetchedAfterMount) return { status: 'loading' };
  if (isError) return { status: 'unavailable' };
  const environment = data?.find(
    ({ id, name }) =>
      name === requested.name && id.startsWith(requested.idPrefix),
  );
  return environment?.online
    ? { status: 'found', environment }
    : { status: 'unavailable' };
}
