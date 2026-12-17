import type { ReactNode } from 'react';
import {
  QueryClient,
  QueryClientProvider,
  QueryObserver,
} from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { createInstance, type i18n as I18n } from 'i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  activeThreadRunsQueryKey,
  resetThreadRunSession,
  threadRunLifecycle,
} from '@/features/thread-run';
import {
  getMcpIntegrationsControllerListAvailableQueryKey,
  getMcpToolAllowancesControllerListQueryKey,
  getThreadsControllerFindAllQueryKey,
  getThreadsControllerFindOneQueryKey,
} from '@ayunis/api-client/endpoints';
import { showError, showInfo } from '@/shared/lib/toast';
import type {
  RunExecutionRequest,
  RunRequestObserver,
} from '@ayunis/chat/runs';
import common from '@/shared/locales/de/common.json';
import { useWebRunObserver } from './useWebRunObserver';

type RunEvent = Parameters<NonNullable<RunRequestObserver['onEvent']>>[0];

const { translations } = vi.hoisted(() => {
  const translations: { i18n?: I18n } = {};
  return { translations };
});
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: translations.i18n,
  }),
}));

vi.mock('@/shared/lib/toast', () => ({
  showError: vi.fn(),
  showInfo: vi.fn(),
}));

const { redirectToLogin } = vi.hoisted(() => ({
  redirectToLogin: vi.fn(),
}));
vi.mock('@/shared/lib/redirect-to-login', () => ({ redirectToLogin }));

const openPanel = vi.hoisted(() => ({
  client: null as { track: ReturnType<typeof vi.fn> } | null,
}));
vi.mock('@/shared/lib/openpanel', () => ({
  get openPanel() {
    return openPanel.client;
  },
}));

const threadId = '00000000-0000-0000-0000-000000000001';
const completed = { failed: false, unauthorized: false, reattachFailed: false };

/** The observer Web passes as `events.observeRun`, for one request of the chat. */
function observeRun(
  request: Partial<RunExecutionRequest> = {},
  {
    queryClient = new QueryClient(),
    voiceInput = false,
    onError,
  }: {
    queryClient?: QueryClient;
    voiceInput?: boolean;
    onError?: (error: Error) => void;
  } = {},
): RunRequestObserver {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(() => useWebRunObserver(), { wrapper });
  return result.current({ threadId, ...request }, voiceInput, onError);
}

function emit(observer: RunRequestObserver, ...events: object[]) {
  events.forEach((event) => observer.onEvent?.(event as RunEvent));
}

describe('useWebRunObserver', () => {
  beforeEach(() => {
    redirectToLogin.mockClear();
    vi.mocked(showError).mockClear();
    vi.mocked(showInfo).mockClear();
  });

  afterEach(() => {
    resetThreadRunSession(new QueryClient());
    vi.restoreAllMocks();
  });

  it('shows integration warnings and refreshes the available integrations', () => {
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const observer = observeRun({}, { queryClient });

    emit(observer, {
      type: 'integration_warning',
      integrationId: 'integration',
      integrationName: 'Fynn',
      threadId,
    });

    expect(showInfo).toHaveBeenCalledWith('chat.integrationUnavailable');
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: getMcpIntegrationsControllerListAvailableQueryKey(),
    });
  });

  it('tells the user which free model answers until premium models are available again', async () => {
    const i18n = createInstance();
    await i18n.init({ lng: 'de', resources: { de: { common } } });
    translations.i18n = i18n;
    const observer = observeRun();

    emit(observer, {
      type: 'fair_use_notice',
      threadId,
      timestamp: '2026-12-16T09:00:00.000Z',
      availableAt: '2026-12-16T13:30:00.000Z',
      window: 'short',
      fallbackModelName: 'Mistral Small',
    });

    expect(showInfo).toHaveBeenCalledWith(
      expect.stringMatching(
        /^Sie haben Premium-Modelle in den letzten Stunden sehr intensiv genutzt\. Ab .+ wieder verfügbar\. Bis dahin können Sie mit Mistral Small weiterarbeiten\.$/,
      ),
    );
  });

  it('redirects to login when the session can no longer be renewed', () => {
    observeRun().onUnauthorized?.();

    expect(redirectToLogin).toHaveBeenCalledOnce();
  });

  it('refreshes tool allowances after an always-allow decision', async () => {
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const observer = observeRun(
      {
        decisions: [{ toolCallId: 'call', approved: true, alwaysAllow: true }],
      },
      { queryClient },
    );

    await observer.onComplete?.(completed, new AbortController().signal);

    expect(invalidate).toHaveBeenCalledWith({
      queryKey: getMcpToolAllowancesControllerListQueryKey(),
    });
  });

  it('refreshes tool allowances when an always-allow continuation is stopped', () => {
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const observer = observeRun(
      {
        decisions: [{ toolCallId: 'call', approved: true, alwaysAllow: true }],
      },
      { queryClient },
    );

    observer.onAbort?.();

    expect(invalidate).toHaveBeenCalledWith({
      queryKey: getMcpToolAllowancesControllerListQueryKey(),
    });
  });

  it('asks the user to retry when the image upload cap is reached', () => {
    const onError = vi.fn();
    const observer = observeRun({}, { onError });

    observer.onError?.(
      new Error(
        '429 {"code":"IMAGE_UPLOADS_BUSY","message":"Too many image uploads are being processed"}',
      ),
    );

    expect(showError).toHaveBeenCalledWith('chat.imageUploadsBusy');
    expect(onError).not.toHaveBeenCalled();
  });

  it('cancels a completion refetch when the session changes', async () => {
    const queryClient = new QueryClient();
    const key = getThreadsControllerFindOneQueryKey(threadId);
    let resolveThread: ((text: string) => void) | undefined;
    let refetchSignal: AbortSignal | undefined;
    queryClient.setQueryDefaults(key, {
      queryFn: ({ signal }) => {
        refetchSignal = signal;
        return new Promise<string>((resolve) => {
          resolveThread = resolve;
        });
      },
    });
    queryClient.setQueryData(key, 'cached thread');
    const observer = observeRun({}, { queryClient });

    const refresh = observer.onComplete?.(
      completed,
      threadRunLifecycle.getSessionSignal(),
    );
    await waitFor(() => expect(refetchSignal).toBeDefined());

    resetThreadRunSession(queryClient);
    queryClient.setQueryData(activeThreadRunsQueryKey(), []);
    resolveThread?.('previous session response');
    await refresh;

    expect(refetchSignal?.aborted).toBe(true);
    expect(queryClient.getQueryData(key)).toBe('cached thread');
    expect(
      queryClient.getQueryState(activeThreadRunsQueryKey())?.isInvalidated,
    ).toBe(false);
  });

  it('cancels an already invalidated thread-list refresh when the session changes', async () => {
    const queryClient = new QueryClient();
    const key = getThreadsControllerFindAllQueryKey();
    let resolveList: ((text: string) => void) | undefined;
    let refreshSignal: AbortSignal | undefined;
    queryClient.setQueryData(key, 'cached list');
    const listObserver = new QueryObserver(queryClient, {
      queryKey: key,
      staleTime: Infinity,
      queryFn: ({ signal }) => {
        refreshSignal = signal;
        return new Promise<string>((resolve) => {
          resolveList = resolve;
        });
      },
    });
    const unsubscribe = listObserver.subscribe(() => undefined);
    const observer = observeRun({}, { queryClient });
    try {
      const refresh = observer.onComplete?.(
        completed,
        threadRunLifecycle.getSessionSignal(),
      );
      await waitFor(() => expect(refreshSignal).toBeDefined());

      resetThreadRunSession(queryClient);
      resolveList?.('previous session list');
      await refresh;

      expect(refreshSignal?.aborted).toBe(true);
      expect(queryClient.getQueryData(key)).toBe('cached list');
    } finally {
      unsubscribe();
    }
  });

  describe('OpenPanel run funnel', () => {
    const track = vi.fn();

    beforeEach(() => {
      track.mockReset();
      openPanel.client = { track };
    });

    afterEach(() => {
      openPanel.client = null;
    });

    function trackedEvents() {
      return track.mock.calls.map(([name]) => name as string);
    }

    const userMessage = (id: string) => ({
      type: 'message',
      message: { id, role: 'user', content: [{ type: 'text', text: 'Frage' }] },
    });
    const runStart = { type: 'session', streaming: true, threadId };
    const runEnd = { type: 'session', streaming: false, threadId };

    it('sends run_started and ai_output_delivered once for a completed message', async () => {
      const observer = observeRun({ text: 'Frage' }, { voiceInput: true });

      emit(observer, runStart, userMessage('sent'), runEnd);
      await observer.onComplete?.(completed, new AbortController().signal);

      expect(trackedEvents()).toEqual(['run_started', 'ai_output_delivered']);
      expect(track).toHaveBeenCalledWith(
        'run_started',
        expect.objectContaining({ thread_turn: 'first', voice_input: true }),
      );
    });

    it('sends only run_started for a run that fails', async () => {
      const observer = observeRun({ text: 'Frage' });

      emit(
        observer,
        userMessage('failed'),
        { type: 'error', code: 'RUN_FAILED' },
        runEnd,
      );
      await observer.onComplete?.(
        { ...completed, failed: true },
        new AbortController().signal,
      );

      expect(trackedEvents()).toEqual(['run_started']);
      expect(track).toHaveBeenCalledWith(
        'run_started',
        expect.objectContaining({ voice_input: false }),
      );
    });

    it('sends only run_started for a run the user stops', () => {
      const observer = observeRun({ text: 'Frage' });

      emit(observer, userMessage('stopped'));
      observer.onAbort?.();

      expect(trackedEvents()).toEqual(['run_started']);
    });

    it('reports a reattached run once and never as started', async () => {
      for (let attempt = 0; attempt < 2; attempt++) {
        const observer = observeRun({ isAttach: true });
        emit(observer, runStart, userMessage('reattached'), runEnd);
        await observer.onComplete?.(completed, new AbortController().signal);
      }

      expect(trackedEvents()).toEqual(['ai_output_delivered']);
    });
  });
});
