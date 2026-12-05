import {
  chatStartedProperties,
  clearOpenPanelIdentity,
  createOpenPanel,
  createRunFunnelTracker,
  identifyOpenPanelUser,
  threadInteractionContext,
  trackOpenPanelEvent,
  type OpenPanelUser,
  type OutlookDraftOutcome,
} from '@ayunis/analytics/openpanel';
import type { GetThreadResponseDto } from '@ayunis/api-client/schemas';
import type {
  RunExecutionRequest,
  RunRequestObserver,
} from '@ayunis/chat/runs';
import type { ChatStarted } from '@ayunis/chat/surface';
import { runtimeConfig } from '@/outlook/api/config';
import { outlookClientTools } from '@/outlook/model/outlook-client-tools';

const openPanel = createOpenPanel({
  apiUrl: runtimeConfig('VITE_OPENPANEL_API_URL'),
  clientId: runtimeConfig('VITE_OPENPANEL_CLIENT_ID'),
  production: import.meta.env.PROD,
  surface: 'outlook',
});

export type LoadedThread = (
  threadId: string,
) => GetThreadResponseDto | undefined;

/** The pane opened signed in; the user stays identified until the session ends. */
export function trackPaneOpened(user: OpenPanelUser): void {
  identifyOpenPanelUser(openPanel, user);
  trackOpenPanelEvent(openPanel, 'addin_opened');
}

export function clearPaneIdentity(): void {
  clearOpenPanelIdentity(openPanel);
}

/** Sent once the new chat settled, unless its start was stopped. */
export function trackChatStarted(started: ChatStarted): void {
  void started.settled.then((stands) => {
    if (stands) {
      trackOpenPanelEvent(
        openPanel,
        'chat_started',
        chatStartedProperties(started),
      );
    }
  });
}

export function observeRunFunnel(loadedThread: LoadedThread) {
  return (
    { threadId, isAttach }: RunExecutionRequest,
    voiceInput: boolean,
  ): RunRequestObserver => {
    const funnel = createRunFunnelTracker(openPanel, {
      isAttach: isAttach ?? false,
      voiceInput,
      getThread: () => loadedThread(threadId),
      surfaceTools: outlookClientTools,
    });
    return {
      onEvent(event) {
        if (event.type === 'message') funnel.observeMessage(event.message);
        if (event.type === 'session' && event.streaming === false) {
          funnel.observeRunEnd();
        }
      },
      onComplete({ failed }) {
        if (!failed) funnel.trackDelivered();
      },
    };
  };
}

export function trackDraftOutcome(
  thread: GetThreadResponseDto | undefined,
  outcome: OutlookDraftOutcome,
): void {
  trackOpenPanelEvent(openPanel, 'productive_outcome', {
    ...threadInteractionContext(thread),
    ...outcome,
  });
}
