import { createContext, useCallback, useContext } from 'react';
import type { ReactNode } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { getThreadsControllerFindOneQueryKey } from '@ayunis/api-client/endpoints';
import type { GetThreadResponseDto } from '@ayunis/api-client/schemas';
import {
  chatOutcomeContext,
  trackOpenPanelEvent,
  type ChatProductiveOutcome,
  type SurfaceTools,
} from '@/shared/lib/openpanel-events';
import { withWorkspaceMemberCount } from '@/shared/lib/openpanel-workspace-members';

export type ProductiveOutcome = ChatProductiveOutcome;

type TrackProductiveOutcome = (outcome: ProductiveOutcome) => void;

/** The chat an outcome belongs to and the tools its page registers. */
export interface OutcomeChat {
  readonly threadId: string;
  /** Classifies the thread's tool calls; see `@ayunis/analytics/openpanel`. */
  readonly surfaceTools: SurfaceTools;
}

/**
 * Sends a productive outcome with the interaction context and context use
 * the chat's thread query holds at that moment.
 */
// eslint-disable-next-line react-refresh/only-export-components -- for the chat page's hooks, which run above the provider
export function trackProductiveOutcome(
  queryClient: QueryClient,
  { threadId, surfaceTools }: OutcomeChat,
  outcome: ProductiveOutcome,
): void {
  const thread = queryClient.getQueryData<GetThreadResponseDto>(
    getThreadsControllerFindOneQueryKey(threadId),
  );
  trackOpenPanelEvent('productive_outcome', {
    ...chatOutcomeContext(
      withWorkspaceMemberCount(queryClient, thread),
      surfaceTools,
    ),
    ...outcome,
  });
}

const ignoreOutcome: TrackProductiveOutcome = () => undefined;

const ProductiveOutcomeContext =
  createContext<TrackProductiveOutcome>(ignoreOutcome);

interface ProductiveOutcomeProviderProps extends OutcomeChat {
  readonly children: ReactNode;
}

/**
 * Marks its children as part of a chat. Outcomes such as copies and downloads
 * are only tracked inside a chat; elsewhere they send nothing.
 */
export function ProductiveOutcomeProvider({
  threadId,
  surfaceTools,
  children,
}: ProductiveOutcomeProviderProps) {
  const queryClient = useQueryClient();
  const track = useCallback<TrackProductiveOutcome>(
    (outcome) =>
      trackProductiveOutcome(queryClient, { threadId, surfaceTools }, outcome),
    [queryClient, threadId, surfaceTools],
  );
  return (
    <ProductiveOutcomeContext.Provider value={track}>
      {children}
    </ProductiveOutcomeContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components -- context hook belongs with its provider by repo convention
export function useTrackProductiveOutcome(): TrackProductiveOutcome {
  return useContext(ProductiveOutcomeContext);
}
