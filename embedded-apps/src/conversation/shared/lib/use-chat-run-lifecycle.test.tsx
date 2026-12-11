import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFetch } from '@/shared/api/transport';
import {
  createAuthenticatedRunEndpoints,
  type RunEndpoints,
} from '@/conversation/shared/lib/run-endpoints';
import {
  createChatRunLifecycle,
  type RunRequestObserver,
} from '@/conversation/shared/lib/run-lifecycle';
import {
  useChatRunLifecycle,
  type ChatRunParams,
} from '@/conversation/shared/lib/use-chat-run-lifecycle';
import { type RunExecutionRequest } from '@/conversation/shared/lib/run-execution';

const cancelRun = vi.fn(() => Promise.resolve());
const lifecycle = createChatRunLifecycle(
  createAuthenticatedRunEndpoints(apiFetch, cancelRun),
);

function useObservedChatRun(params: ChatRunParams, transport?: RunEndpoints) {
  return useChatRunLifecycle(lifecycle, params, { transport });
}

const threadId = '00000000-0000-0000-0000-000000000001';
const otherThreadId = '00000000-0000-0000-0000-000000000002';

function createControlledSseResponse() {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const response = new Response(
    new ReadableStream<Uint8Array>({
      start(streamController) {
        controller = streamController;
      },
    }),
    { status: 200 },
  );
  return {
    response,
    send: (data: object) =>
      controller.enqueue(
        new TextEncoder().encode(`data: ${JSON.stringify(data)}\n`),
      ),
    close: () => controller.close(),
    fail: (reason: unknown) => controller.error(reason),
  };
}

describe('useChatRunLifecycle', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    lifecycle.abortActiveThreadRun(threadId);
    lifecycle.abortActiveThreadRun(otherThreadId);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('registers the streamed request for thread-level cancellation', async () => {
    const fetchMock = vi.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('The operation was aborted', 'AbortError'));
          });
        }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useObservedChatRun({ threadId }));

    let sendPromise: Promise<void> | undefined;
    act(() => {
      sendPromise = result.current.sendTextMessage({ text: 'Bitte antworte.' });
    });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());

    act(() => lifecycle.abortActiveThreadRun(threadId));
    await act(async () => await sendPromise);

    const request = fetchMock.mock.calls[0]?.[1];
    expect(request?.signal?.aborted).toBe(true);
  });

  it('dispatches stream events only while their thread is selected', async () => {
    const stream = createControlledSseResponse();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(stream.response));
    const firstThreadHandler = vi.fn();
    const secondThreadHandler = vi.fn();
    const returnedThreadHandler = vi.fn();
    const { result, rerender } = renderHook(
      ({ currentThreadId, onMessageEvent }) =>
        useObservedChatRun({ threadId: currentThreadId, onMessageEvent }),
      {
        initialProps: {
          currentThreadId: threadId,
          onMessageEvent: firstThreadHandler,
        },
      },
    );

    let sendPromise: Promise<void> | undefined;
    act(() => {
      sendPromise = result.current.sendTextMessage({ text: 'Erster Chat.' });
    });
    rerender({
      currentThreadId: otherThreadId,
      onMessageEvent: secondThreadHandler,
    });
    await act(async () => {
      stream.send({ type: 'message', message: { id: 'ignored' } });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(firstThreadHandler).not.toHaveBeenCalled();
    expect(secondThreadHandler).not.toHaveBeenCalled();

    rerender({
      currentThreadId: threadId,
      onMessageEvent: returnedThreadHandler,
    });
    act(() => {
      stream.send({ type: 'message', message: { id: 'visible' } });
      stream.close();
    });
    await act(async () => await sendPromise);

    expect(secondThreadHandler).not.toHaveBeenCalled();
    expect(returnedThreadHandler).toHaveBeenCalledWith(
      expect.objectContaining({ message: { id: 'visible' } }),
    );
  });

  it('runs request lifecycle callbacks while another thread is selected', async () => {
    const stream = createControlledSseResponse();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(stream.response));
    const onMessageReceived = vi.fn();
    const onErrorEvent = vi.fn();
    const onComplete = vi.fn();
    const { result, rerender } = renderHook(
      ({ currentThreadId }) =>
        useObservedChatRun({
          threadId: currentThreadId,
          onMessageReceived,
          onErrorEvent,
          onComplete,
        }),
      { initialProps: { currentThreadId: threadId } },
    );

    let sendPromise: Promise<void> | undefined;
    act(() => {
      sendPromise = result.current.sendTextMessage({ text: 'Erster Chat.' });
    });
    rerender({ currentThreadId: otherThreadId });
    act(() => {
      stream.send({ type: 'message', message: { id: 'persisted' } });
      stream.send({ type: 'error', code: 'RUN_FAILED' });
      stream.close();
    });
    await act(async () => await sendPromise);

    expect(onMessageReceived).toHaveBeenCalledOnce();
    expect(onErrorEvent).toHaveBeenCalledOnce();
    expect(onComplete).toHaveBeenCalledWith(true);
  });

  it('dispatches later events to a remounted hook for the request thread', async () => {
    const stream = createControlledSseResponse();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(stream.response));
    const staleHandler = vi.fn();
    const remountedHandler = vi.fn();
    const firstHook = renderHook(
      () => useObservedChatRun({ threadId, onMessageEvent: staleHandler }),
      {},
    );

    let sendPromise: Promise<void> | undefined;
    act(() => {
      sendPromise = firstHook.result.current.sendTextMessage({
        text: 'Erster Chat.',
      });
    });
    firstHook.unmount();
    renderHook(
      () => useObservedChatRun({ threadId, onMessageEvent: remountedHandler }),
      {},
    );
    act(() => {
      stream.send({ type: 'message', message: { id: 'visible' } });
      stream.close();
    });
    await act(async () => await sendPromise);

    expect(staleHandler).not.toHaveBeenCalled();
    expect(remountedHandler).toHaveBeenCalledWith(
      expect.objectContaining({ message: { id: 'visible' } }),
    );
  });

  it('delivers the latest state that streamed while the chat was closed once it is reopened', async () => {
    const stream = createControlledSseResponse();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(stream.response));
    const reopenedMessages = vi.fn();
    const reopenedMasks = vi.fn();
    const firstHook = renderHook(() => useObservedChatRun({ threadId }));
    let sendPromise: Promise<void> | undefined;
    act(() => {
      sendPromise = firstHook.result.current.sendTextMessage({
        text: 'Was gilt für Hunde?',
      });
    });
    firstHook.unmount();
    await act(async () => {
      stream.send({ type: 'masks', masks: [{ id: 'mask-1' }] });
      stream.send({ type: 'message', message: { id: 'answer', text: 'Laut' } });
      stream.send({
        type: 'message',
        message: { id: 'answer', text: 'Laut Satzung' },
      });
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    renderHook(
      () =>
        useObservedChatRun({
          threadId,
          onMessageEvent: reopenedMessages,
          onMasksEvent: reopenedMasks,
        }),
      {},
    );

    expect(reopenedMasks).toHaveBeenCalledWith(
      expect.objectContaining({ masks: [{ id: 'mask-1' }] }),
    );
    expect(reopenedMessages).toHaveBeenCalledOnce();
    expect(reopenedMessages).toHaveBeenCalledWith(
      expect.objectContaining({
        message: { id: 'answer', text: 'Laut Satzung' },
      }),
    );
    act(() => stream.close());
    await act(async () => await sendPromise);
  });

  it('does not report a failed attach as a message that could not be sent', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('boom', { status: 500 })),
    );
    const onError = vi.fn();
    const { result } = renderHook(
      () => useObservedChatRun({ threadId, onError }),
      {},
    );

    let attachError: unknown;
    await act(async () => {
      await result.current.attach().catch((error: unknown) => {
        attachError = error;
      });
    });

    expect(attachError).toBeInstanceOf(Error);
    expect(onError).not.toHaveBeenCalled();
  });

  it('keeps concurrent thread request outcomes independent', async () => {
    const firstStream = createControlledSseResponse();
    const secondStream = createControlledSseResponse();
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(firstStream.response)
        .mockResolvedValueOnce(secondStream.response),
    );
    const firstComplete = vi.fn();
    const secondComplete = vi.fn();
    const { result, rerender } = renderHook(
      ({ currentThreadId, onComplete }) =>
        useObservedChatRun({ threadId: currentThreadId, onComplete }),
      {
        initialProps: {
          currentThreadId: threadId,
          onComplete: firstComplete,
        },
      },
    );

    let firstPromise: Promise<void> | undefined;
    act(() => {
      firstPromise = result.current.sendTextMessage({ text: 'Erster Chat.' });
    });
    rerender({
      currentThreadId: otherThreadId,
      onComplete: secondComplete,
    });
    let secondPromise: Promise<void> | undefined;
    act(() => {
      secondPromise = result.current.sendTextMessage({ text: 'Zweiter Chat.' });
    });
    await act(async () => {
      firstStream.send({ type: 'error', code: 'FIRST_RUN_FAILED' });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    rerender({ currentThreadId: threadId, onComplete: firstComplete });
    firstStream.close();
    await act(async () => await firstPromise);
    expect(firstComplete).toHaveBeenCalledWith(true);

    rerender({
      currentThreadId: otherThreadId,
      onComplete: secondComplete,
    });
    secondStream.close();
    await act(async () => await secondPromise);
    expect(secondComplete).toHaveBeenCalledWith(false);
  });

  it('keeps a request active across unmount and lets a remounted hook cancel it', async () => {
    const fetchMock = vi.fn(
      (_input: RequestInfo | URL, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('The operation was aborted', 'AbortError'));
          });
        }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const firstHook = renderHook(() => useObservedChatRun({ threadId }));

    let sendPromise: Promise<void> | undefined;
    act(() => {
      sendPromise = firstHook.result.current.sendTextMessage({
        text: 'Erster Chat.',
      });
    });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());

    firstHook.unmount();
    const request = fetchMock.mock.calls[0]?.[1];
    expect(request?.signal?.aborted).toBe(false);

    const remountedHook = renderHook(() => useObservedChatRun({ threadId }));
    act(() => remountedHook.result.current.abort());
    await act(async () => await sendPromise);

    expect(request?.signal?.aborted).toBe(true);
  });

  it('cancels the run on the server when stopped, since it outlives the request', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_input: RequestInfo | URL, init?: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => {
              reject(
                new DOMException('The operation was aborted', 'AbortError'),
              );
            });
          }),
      ),
    );
    const { result } = renderHook(() => useObservedChatRun({ threadId }));
    let sendPromise: Promise<void> | undefined;
    act(() => {
      sendPromise = result.current.sendTextMessage({ text: 'Lange Aufgabe' });
    });

    act(() => result.current.abort());
    await act(async () => await sendPromise);

    expect(cancelRun).toHaveBeenCalledWith(threadId);
  });

  it('attaches to the run in progress on the thread and streams it', async () => {
    const stream = createControlledSseResponse();
    const fetchMock = vi.fn().mockResolvedValue(stream.response);
    vi.stubGlobal('fetch', fetchMock);
    const onSessionEvent = vi.fn();
    const onComplete = vi.fn();
    const { result } = renderHook(
      () => useObservedChatRun({ threadId, onSessionEvent, onComplete }),
      {},
    );

    let attachPromise: Promise<void> | undefined;
    act(() => {
      attachPromise = result.current.attach();
    });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    await act(async () => {
      stream.send({ type: 'session', streaming: true, threadId });
      stream.close();
      await attachPromise;
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(new RegExp(`/runs/threads/${threadId}/events$`));
    expect(init.method).toBe('GET');
    expect(onSessionEvent).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'session', streaming: true }),
    );
    expect(onComplete).toHaveBeenCalledWith(false);
  });

  it('finishes quietly when the thread has no run left to attach to', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(null, { status: 204 })),
    );
    const onError = vi.fn();
    const onComplete = vi.fn();
    const { result } = renderHook(
      () => useObservedChatRun({ threadId, onError, onComplete }),
      {},
    );

    await act(async () => {
      await result.current.attach();
    });

    expect(onError).not.toHaveBeenCalled();
    expect(onComplete).toHaveBeenCalledWith(false);
  });

  describe('message batching', () => {
    beforeEach(() => {
      vi.useFakeTimers({
        toFake: ['requestAnimationFrame', 'cancelAnimationFrame'],
      });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    function renderStreamingHook(
      params: Omit<Parameters<typeof useObservedChatRun>[0], 'threadId'>,
      { startedBeforeMount = false } = {},
    ) {
      const stream = createControlledSseResponse();
      const fetchMock = vi.fn().mockResolvedValue(stream.response);
      vi.stubGlobal('fetch', fetchMock);
      const startedRequest = startedBeforeMount
        ? {
            controller: new AbortController(),
            response: Promise.resolve(stream.response),
          }
        : undefined;
      const { result } = renderHook(
        () => useObservedChatRun({ threadId, ...params }),
        {},
      );
      let sendPromise: Promise<void> | undefined;
      act(() => {
        sendPromise = result.current.sendTextMessage({
          text: 'Frage',
          startedRequest,
        });
      });
      const sendAndRead = async (...events: object[]) => {
        await act(async () => {
          events.forEach((event) => stream.send(event));
          await new Promise((resolve) => setTimeout(resolve, 0));
        });
      };
      const finish = async () => {
        stream.close();
        await act(async () => await sendPromise);
      };
      return { result, sendAndRead, finish, fetchMock };
    }

    it('applies streamed messages once per animation frame, keeping the latest per message', async () => {
      const onMessageEvent = vi.fn();
      const { sendAndRead, finish } = renderStreamingHook({ onMessageEvent });

      await sendAndRead(
        { type: 'message', message: { id: 'answer', text: 'H' } },
        { type: 'message', message: { id: 'tool', text: 'Suche' } },
        { type: 'message', message: { id: 'answer', text: 'Hallo' } },
      );
      expect(onMessageEvent).not.toHaveBeenCalled();

      act(() => vi.advanceTimersToNextFrame());

      expect(onMessageEvent.mock.calls.map(([event]) => event)).toEqual([
        { type: 'message', message: { id: 'answer', text: 'Hallo' } },
        { type: 'message', message: { id: 'tool', text: 'Suche' } },
      ]);
      await finish();
    });

    it('applies pending messages before other events and before completing', async () => {
      const calls: string[] = [];
      const { sendAndRead, finish } = renderStreamingHook({
        onMessageEvent: (event) => calls.push(`message:${event.message.id}`),
        onThreadEvent: () => calls.push('thread'),
        onErrorEvent: () => calls.push('error'),
        onComplete: () => calls.push('complete'),
      });

      await sendAndRead(
        { type: 'message', message: { id: 'first' } },
        { type: 'thread', title: 'Titel' },
        { type: 'message', message: { id: 'partial' } },
        { type: 'error', code: 'RUN_FAILED' },
        { type: 'message', message: { id: 'final' } },
      );
      await finish();

      expect(calls).toEqual([
        'message:first',
        'thread',
        'message:partial',
        'error',
        'message:final',
        'complete',
      ]);
    });

    it('applies pending messages as soon as the run is cancelled', async () => {
      const onMessageEvent = vi.fn();
      const { result, sendAndRead, finish } = renderStreamingHook({
        onMessageEvent,
      });

      await sendAndRead({ type: 'message', message: { id: 'partial' } });
      act(() => result.current.abort());

      expect(onMessageEvent).toHaveBeenCalledWith(
        expect.objectContaining({ message: { id: 'partial' } }),
      );
      await finish();
    });

    it('batches a run started before the chat page mounted and applies it on cancel', async () => {
      const onMessageEvent = vi.fn();
      const { result, sendAndRead, finish, fetchMock } = renderStreamingHook(
        { onMessageEvent },
        { startedBeforeMount: true },
      );

      await sendAndRead(
        { type: 'message', message: { id: 'answer', text: 'H' } },
        { type: 'message', message: { id: 'answer', text: 'Hallo' } },
      );
      expect(onMessageEvent).not.toHaveBeenCalled();

      act(() => vi.advanceTimersToNextFrame());
      expect(onMessageEvent.mock.calls.map(([event]) => event)).toEqual([
        { type: 'message', message: { id: 'answer', text: 'Hallo' } },
      ]);

      await sendAndRead({
        type: 'message',
        message: { id: 'answer', text: 'Hallo Welt' },
      });
      act(() => result.current.abort());

      expect(onMessageEvent).toHaveBeenLastCalledWith({
        type: 'message',
        message: { id: 'answer', text: 'Hallo Welt' },
      });
      expect(fetchMock).not.toHaveBeenCalled();
      await finish();
    });
  });

  describe('run observer', () => {
    function useHostObservedChatRun(
      params: ChatRunParams,
      observer: RunRequestObserver,
      runtime = lifecycle,
    ) {
      const observeRequest = vi.fn(
        (_request: RunExecutionRequest, _voiceInput: boolean) => observer,
      );
      return {
        observeRequest,
        run: useChatRunLifecycle(runtime, params, { observeRequest }),
      };
    }

    it('passes integration warnings to the observer without failing the run', async () => {
      const stream = createControlledSseResponse();
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(stream.response));
      const onEvent = vi.fn();
      const onErrorEvent = vi.fn();
      const onComplete = vi.fn();
      const { result } = renderHook(() =>
        useHostObservedChatRun(
          { threadId, onErrorEvent, onComplete },
          { onEvent },
        ),
      );
      stream.send({
        type: 'integration_warning',
        integrationId: 'integration',
        integrationName: 'Fynn',
        threadId,
      });
      stream.send({ type: 'session', streaming: false, threadId });
      stream.close();
      await act(async () => {
        await result.current.run.sendTextMessage({ text: 'Weiter' });
      });

      expect(onEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'integration_warning',
          integrationName: 'Fynn',
        }),
      );
      expect(onErrorEvent).not.toHaveBeenCalled();
      expect(onComplete).toHaveBeenCalledWith(false);
    });

    it('hands an expired session to the observer instead of reporting an error', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
          new Response(JSON.stringify({ message: 'Unauthorized' }), {
            status: 401,
          }),
        ),
      );
      const onUnauthorized = vi.fn();
      const onError = vi.fn();
      const onComplete = vi.fn();
      const { result } = renderHook(() =>
        useHostObservedChatRun(
          { threadId, onError, onComplete },
          { onUnauthorized },
        ),
      );

      await act(async () => {
        await result.current.run.sendTextMessage({ text: 'Bitte antworte.' });
      });

      expect(onUnauthorized).toHaveBeenCalledOnce();
      expect(onError).not.toHaveBeenCalled();
      expect(onComplete).toHaveBeenCalledWith(true);
    });

    it('lets the observer report why a send failed', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(
          new Response(
            JSON.stringify({
              code: 'IMAGE_UPLOADS_BUSY',
              message: 'Too many image uploads are being processed',
            }),
            { status: 429 },
          ),
        ),
      );
      const onObservedError = vi.fn();
      const onError = vi.fn();
      const { result } = renderHook(() =>
        useHostObservedChatRun(
          { threadId, onError },
          { onError: onObservedError },
        ),
      );

      await act(async () => {
        await result.current.run.sendTextMessage({
          text: 'Was steht auf dem Schild?',
          images: [
            {
              file: new File(['photo'], 'schild.jpg', { type: 'image/jpeg' }),
              altText: 'schild.jpg',
            },
          ],
        });
      });

      expect(onObservedError).toHaveBeenCalledOnce();
      expect(String(onObservedError.mock.calls[0]?.[0])).toContain(
        'IMAGE_UPLOADS_BUSY',
      );
      expect(onError).not.toHaveBeenCalled();
    });

    it('tells the observer which decisions a stopped continuation carried', async () => {
      const stream = createControlledSseResponse();
      vi.stubGlobal(
        'fetch',
        vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
          init?.signal?.addEventListener('abort', () => {
            stream.fail(
              new DOMException('The operation was aborted', 'AbortError'),
            );
          });
          return Promise.resolve(stream.response);
        }),
      );
      const onAbort = vi.fn();
      const decisions = [
        { toolCallId: 'call', approved: true, alwaysAllow: true },
      ];
      const { result } = renderHook(() =>
        useHostObservedChatRun({ threadId }, { onAbort }),
      );
      let continuation: Promise<void> | undefined;

      act(() => {
        continuation = result.current.run.sendToolCallDecisions(decisions);
      });
      act(() => result.current.run.abort());
      await act(async () => await continuation);

      expect(result.current.observeRequest).toHaveBeenCalledWith(
        expect.objectContaining({ threadId, decisions }),
        false,
        undefined,
      );
      expect(onAbort).toHaveBeenCalledOnce();
    });

    it('tells the observer whether a request attaches and whether it was spoken', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(() => Promise.resolve(new Response(null, { status: 204 }))),
      );
      const { result } = renderHook(() =>
        useHostObservedChatRun({ threadId }, {}),
      );

      await act(async () => {
        await result.current.run.sendTextMessage({
          text: 'Frage',
          voiceInput: true,
        });
        await result.current.run.attach();
      });

      const requests = result.current.observeRequest.mock.calls;
      expect(requests[0]?.[0].isAttach).toBeUndefined();
      expect(requests[0]?.[1]).toBe(true);
      expect(requests[1]?.[0]).toMatchObject({ threadId, isAttach: true });
      expect(requests[1]?.[1]).toBe(false);
    });

    it('ends the session it gave the observer when the runtime resets', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(new Response(null, { status: 204 })),
      );
      const runtime = createChatRunLifecycle(
        createAuthenticatedRunEndpoints(apiFetch, cancelRun),
      );
      let session: AbortSignal | undefined;
      let finishRefresh: (() => void) | undefined;
      const onComplete = vi.fn(
        (_outcome: unknown, signal: AbortSignal) =>
          new Promise<void>((resolve) => {
            session = signal;
            finishRefresh = resolve;
          }),
      );
      const { result } = renderHook(() =>
        useHostObservedChatRun({ threadId }, { onComplete }, runtime),
      );

      const send = result.current.run.sendTextMessage({ text: 'Fertig' });
      await waitFor(() => expect(session).toBeDefined());
      expect(onComplete).toHaveBeenCalledWith(
        expect.objectContaining({ failed: false, unauthorized: false }),
        session,
      );
      expect(session?.aborted).toBe(false);

      runtime.reset();
      finishRefresh?.();
      await send;

      expect(session?.aborted).toBe(true);
    });
  });
});
