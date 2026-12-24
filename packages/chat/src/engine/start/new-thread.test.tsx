import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ChatRuntimeProvider,
  ThreadProvider,
  createChatRuntime,
  useComposer,
  useThread,
  type ChatCreatedThread,
  type ChatStartOptions,
  type NewChatStart,
} from '#/engine/index.ts';
import {
  answerChatApi,
  servedChatClient,
} from '#/test-host/serve-chat-api.tsx';

const mocks = vi.hoisted(() => ({
  request: vi.fn(),
  upload: vi.fn(),
  notice: vi.fn(),
}));
vi.mock('@ayunis/api-client/source-upload', () => ({
  uploadSourceFile: mocks.upload,
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const thread = { id: 'thread-1', sources: [], messages: [] };

const start: NewChatStart = {
  text: 'Fasse den Haushalt zusammen',
  modelId: 'model-1',
  isAnonymous: false,
  sources: [],
  onSourceStatus: () => undefined,
};

function withFiles(...names: string[]): NewChatStart {
  return {
    ...start,
    sources: names.map((name) => ({
      id: name,
      name,
      type: 'text',
      file: new File(['pdf'], name),
    })),
  };
}

function delayCreate() {
  let resolve!: (value: typeof thread) => void;
  const pending = new Promise<typeof thread>((done) => {
    resolve = done;
  });
  mocks.request.mockImplementation(({ url }: { url: string }) =>
    url === '/threads' ? pending : Promise.resolve({}),
  );
  return () => resolve(thread);
}

function createdChats() {
  return mocks.request.mock.calls
    .map(([config]) => config as { method: string; url: string; data: unknown })
    .filter(({ method, url }) => method === 'POST' && url === '/threads')
    .map(({ data }) => data);
}

function setup(options: { messageContext?: () => unknown } = {}) {
  const runtime = createChatRuntime(servedChatClient());
  runtime.notices.subscribe(mocks.notice);
  const startRun = vi
    .spyOn(runtime.runs, 'startThreadRun')
    .mockImplementation(() => undefined);
  const deferRun = vi.spyOn(runtime.runs, 'deferThreadRun');
  const cancelStarted = vi.spyOn(runtime.runs, 'cancelStartedThreadRun');
  const onThreadCreated = vi.fn<(created: ChatCreatedThread) => void>();
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <ChatRuntimeProvider runtime={runtime}>
        <ThreadProvider
          threadId={null}
          onThreadCreated={onThreadCreated}
          messageContext={options.messageContext}
        >
          {children}
        </ThreadProvider>
      </ChatRuntimeProvider>
    </QueryClientProvider>
  );
  const render = () =>
    renderHook(
      () => {
        const composer = useComposer();
        const scope = useThread();
        if (composer.kind !== 'new' || scope.kind !== 'new') {
          throw new Error('Not a new chat');
        }
        return { composer, status: scope.status };
      },
      { wrapper },
    );
  return {
    runtime,
    startRun,
    deferRun,
    cancelStarted,
    onThreadCreated,
    render,
  };
}

/** Sends, and waits until the start is through or stopped. */
async function sendAndSettle(
  result: {
    current: ReturnType<
      ReturnType<typeof setup>['render']
    >['result']['current'];
  },
  sent: NewChatStart = start,
  options?: ChatStartOptions,
) {
  await act(async () => {
    result.current.composer.send(sent, undefined, options);
    await Promise.resolve();
  });
  await waitFor(() => expect(result.current.status).not.toBe('creating'), {
    timeout: 5_000,
  });
}

beforeEach(() => {
  mocks.request.mockImplementation(({ url }: { url: string }) =>
    url === '/threads' ? Promise.resolve(thread) : Promise.resolve({}),
  );
  mocks.upload.mockResolvedValue([]);
  answerChatApi(mocks.request);
});
afterEach(() => vi.clearAllMocks());

describe('a new chat', () => {
  it('sends its first message with the host context captured when the user sent it', async () => {
    let openItem = 'mail-A';
    const chat = setup({ messageContext: () => openItem });
    const resolve = delayCreate();
    const { result } = chat.render();

    act(() => result.current.composer.send(start));
    openItem = 'mail-B';
    await act(async () => resolve());

    await waitFor(() =>
      expect(chat.startRun).toHaveBeenCalledWith(
        expect.objectContaining({ threadId: thread.id, context: 'mail-A' }),
      ),
    );
  });

  it('sends the first message of a chat without files right away and reports the chat', async () => {
    const chat = setup();
    const { result } = chat.render();

    await sendAndSettle(result);

    expect(chat.startRun).toHaveBeenCalledWith({
      threadId: thread.id,
      text: start.text,
      images: [],
      skillId: undefined,
      voiceInput: undefined,
      context: undefined,
    });
    expect(chat.onThreadCreated).toHaveBeenCalledWith(
      expect.objectContaining({ thread }),
    );
    expect(result.current.status).toBe('created');
  });

  it('creates the chat with the composer’s start options and those of the send', async () => {
    const chat = setup();
    const { result } = chat.render();
    act(() =>
      result.current.composer.setStartOptions({
        thread: { workspaceId: 'workspace-1' },
        knowledgeBases: [{ id: 'kb-1', name: 'Haushalt' }],
      }),
    );

    await sendAndSettle(result, start, {
      thread: { origin: { kind: 'onboarding', stage: 'first_skill' } },
    });

    expect(createdChats()).toEqual([
      expect.objectContaining({
        origin: { kind: 'onboarding', stage: 'first_skill' },
        modelId: 'model-1',
      }),
    ]);
    expect(createdChats()[0]).not.toHaveProperty('workspaceId');
    expect(
      mocks.request.mock.calls.some(
        ([{ url }]) => url === '/threads/thread-1/knowledge-bases/kb-1',
      ),
    ).toBe(true);
  });

  it('holds the first message of a chat with files until they are processed', async () => {
    const chat = setup();
    const { result } = chat.render();

    await sendAndSettle(result, withFiles('haushalt.pdf'));

    expect(chat.startRun).not.toHaveBeenCalled();
    expect(chat.deferRun).toHaveBeenCalledWith(
      expect.objectContaining({ threadId: thread.id, text: start.text }),
    );
    expect(chat.onThreadCreated).toHaveBeenCalledOnce();
    chat.runtime.runs.cancelDeferredThreadRun(thread.id);
  });

  // A host that shows the reported chat right away must see its files
  // processing, or the chat sends the held message before they are ready.
  it('reports the created chat with its uploaded files', async () => {
    const uploaded = {
      id: 'source-1',
      name: 'haushalt.pdf',
      status: 'processing',
    };
    mocks.upload.mockResolvedValue([uploaded]);
    const chat = setup();
    const { result } = chat.render();

    await sendAndSettle(result, withFiles('haushalt.pdf'));

    const [[created]] = chat.onThreadCreated.mock.calls;
    expect(created.thread.sources).toEqual([uploaded]);
    chat.runtime.runs.cancelDeferredThreadRun(thread.id);
  });

  it('does not report the chat before its files are uploaded', async () => {
    mocks.upload.mockReturnValue(new Promise(() => undefined));
    const chat = setup();
    const { result } = chat.render();

    act(() => result.current.composer.send(withFiles('haushalt.pdf')));

    await waitFor(() => expect(mocks.upload).toHaveBeenCalledOnce());
    expect(result.current.composer.busy).toBe(true);
    expect(chat.onThreadCreated).not.toHaveBeenCalled();
  });

  it('stops the other uploads when one fails, says why and sends nothing', async () => {
    const signals: AbortSignal[] = [];
    mocks.upload.mockImplementation(
      (file: File, _target: unknown, signal: AbortSignal) => {
        signals.push(signal);
        if (file.name === 'broken.pdf') {
          return Promise.reject(new Error('Unreadable'));
        }
        return new Promise((_resolve, reject) =>
          signal.addEventListener('abort', () => reject(new Error('Aborted'))),
        );
      },
    );
    const chat = setup();
    const { result } = chat.render();

    await sendAndSettle(result, withFiles('haushalt.pdf', 'broken.pdf'));

    expect(signals.every((signal) => signal.aborted)).toBe(true);
    expect(mocks.notice).toHaveBeenCalledWith({
      level: 'error',
      ns: 'common',
      key: 'sources.failedToAdd',
    });
    expect(chat.onThreadCreated).not.toHaveBeenCalled();
    expect(result.current.composer.busy).toBe(false);
  });

  it('stays quiet and reports nothing when the user stops it while it is created', async () => {
    const chat = setup();
    const resolve = delayCreate();
    const { result } = chat.render();
    act(() => result.current.composer.send(start));
    await waitFor(() => expect(result.current.status).toBe('creating'));

    act(() => result.current.composer.stop());
    await act(async () => resolve());

    expect(mocks.notice).not.toHaveBeenCalled();
    expect(chat.onThreadCreated).not.toHaveBeenCalled();
    expect(chat.startRun).not.toHaveBeenCalled();
    expect(result.current.composer.busy).toBe(false);
  });

  it('says why when the chat cannot be created in its mode and reports nothing', async () => {
    mocks.request.mockRejectedValue({
      isAxiosError: true,
      response: { status: 409, data: { code: 'MODEL_MODE_UNAVAILABLE' } },
    });
    const chat = setup();
    const { result } = chat.render();

    await sendAndSettle(result, { ...start, mode: 'auto' });

    expect(mocks.notice).toHaveBeenCalledWith({
      level: 'error',
      ns: 'chat',
      key: 'chat.errorModeUnavailable',
    });
    expect(chat.onThreadCreated).not.toHaveBeenCalled();
  });

  it('cancels the first message’s run when stopped after the chat was created', async () => {
    const chat = setup();
    const { result } = chat.render();
    await sendAndSettle(result);
    expect(result.current.composer.busy).toBe(true);

    act(() => result.current.composer.stop());

    expect(chat.cancelStarted).toHaveBeenCalledWith(thread.id);
    expect(result.current.composer.busy).toBe(false);
  });

  it('keeps creating the chat after its view closed and reports it', async () => {
    const chat = setup();
    const resolve = delayCreate();
    const { result, unmount } = chat.render();
    act(() => result.current.composer.send(start));
    await waitFor(() => expect(result.current.status).toBe('creating'));

    unmount();
    await act(async () => resolve());

    await waitFor(() => expect(chat.onThreadCreated).toHaveBeenCalledOnce());
    expect(chat.startRun).toHaveBeenCalledOnce();
  });

  it('stops creating a chat whose view closed when the session stops its new chats', async () => {
    const chat = setup();
    const resolve = delayCreate();
    const { result, unmount } = chat.render();
    act(() => result.current.composer.send(start));
    await waitFor(() => expect(result.current.status).toBe('creating'));
    unmount();

    chat.runtime.newThreads.stopCreating();
    await act(async () => resolve());

    expect(chat.onThreadCreated).not.toHaveBeenCalled();
    expect(chat.startRun).not.toHaveBeenCalled();
  });
});
