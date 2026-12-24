import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { ChatRuntimeProvider, createChatRuntime } from '#/engine/index.ts';
import { HostNewChat, type HostConfig } from '#/test-host/compositions.tsx';
import {
  answerChatApi,
  servedChatClient,
} from '#/test-host/serve-chat-api.tsx';

interface ServedConfig {
  readonly method: string;
  readonly url: string;
  readonly data?: unknown;
}

const mocks = vi.hoisted(() => ({
  request: vi.fn<(config: ServedConfig) => Promise<unknown>>(),
}));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const model = {
  id: 'model-1',
  displayName: 'Municipal model',
  isDefault: true,
  canVision: true,
};

const API: Record<string, unknown> = {
  'GET /models/permitted/language-models': [model],
  'GET /models/modes': [
    {
      mode: 'auto',
      permittedModelId: model.id,
      anonymousPermittedModelId: model.id,
    },
  ],
  'GET /feature-toggles': {},
  'GET /academy-access/status': { allowed: true },
  'GET /models/embedding/enabled': { isEmbeddingModelEnabled: false },
  'GET /models/default-selection': { mode: null, permittedModelId: model.id },
  'GET /chat-settings/chat-start-defaults': { anonymousModeByDefault: false },
  'POST /threads': { id: 'thread-1', sources: [], messages: [] },
};

function renderNewChat(config: Partial<HostConfig> = {}) {
  const runtime = createChatRuntime(servedChatClient({ send: vi.fn() }));
  vi.spyOn(runtime.runs, 'startThreadRun').mockImplementation(() => undefined);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <ChatRuntimeProvider runtime={runtime}>{children}</ChatRuntimeProvider>
    </QueryClientProvider>
  );
  const rendered = render(
    <HostNewChat
      config={{
        sessionKey: 'user-1',
        layout: 'page',
        events: { onNewChat: vi.fn() },
        ...config,
      }}
      greeting="Guten Morgen"
    />,
    { wrapper },
  );
  return { ...rendered, runtime };
}

async function composerReady() {
  await waitFor(() =>
    expect(screen.getByTestId('chat-model-selector').textContent).toContain(
      model.displayName,
    ),
  );
}

beforeAll(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
afterAll(() => vi.unstubAllGlobals());

beforeEach(() => {
  vi.clearAllMocks();
  mocks.request.mockImplementation(({ method, url }) => {
    const key = `${method} ${url}`;
    return key in API
      ? Promise.resolve(API[key])
      : Promise.reject(new Error(`Not served: ${key}`));
  });
  answerChatApi(mocks.request);
});

describe('NewChat.Root', () => {
  describe('opening the created chat', () => {
    beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
    afterEach(() => vi.useRealTimers());

    async function sendFirstMessage(onThreadCreated: () => void) {
      const view = renderNewChat({
        events: { onNewChat: vi.fn(), onThreadCreated },
      });
      await composerReady();
      fireEvent.change(screen.getByTestId('input'), {
        target: { value: 'Hallo' },
      });
      fireEvent.click(screen.getByTestId('send'));
      await waitFor(() =>
        expect(view.runtime.runs.startThreadRun).toHaveBeenCalledOnce(),
      );
      return view;
    }

    it('reports the created chat once the new chat has settled', async () => {
      const onThreadCreated = vi.fn();
      await sendFirstMessage(onThreadCreated);
      expect(onThreadCreated).not.toHaveBeenCalled();

      await act(async () => vi.advanceTimersByTime(3_000));

      expect(onThreadCreated).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          thread: expect.objectContaining({ id: 'thread-1' }),
        }),
      );
    });

    it('never reports a chat whose session ended after the user left the settling new chat', async () => {
      const onThreadCreated = vi.fn();
      const { runtime, unmount } = await sendFirstMessage(onThreadCreated);

      unmount();
      act(() => runtime.reset());
      await act(async () => vi.advanceTimersByTime(3_000));

      expect(onThreadCreated).not.toHaveBeenCalled();
    });

    it('never reports a chat whose start was stopped while the new chat settled', async () => {
      const onThreadCreated = vi.fn();
      await sendFirstMessage(onThreadCreated);

      fireEvent.click(screen.getByTestId('cancel'));
      await act(async () => vi.advanceTimersByTime(3_000));

      expect(onThreadCreated).not.toHaveBeenCalled();
      expect(screen.getByTestId<HTMLTextAreaElement>('input').value).toBe(
        'Hallo',
      );
    });
  });
});
