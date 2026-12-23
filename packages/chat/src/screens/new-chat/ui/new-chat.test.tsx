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
import type { ChatViewConfig } from '#/shared/config/chat-config.ts';
import { NewChat } from './new-chat';
import { ChatRuntimeProvider, createChatRuntime } from '#/engine/index.ts';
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

let pendingCreation = false;

function requested(method: string, url: string) {
  return mocks.request.mock.calls
    .map(([config]) => config)
    .filter((config) => config.method === method && config.url === url);
}

function createdChat() {
  return requested('POST', '/threads')[0]?.data as Record<string, unknown>;
}

function renderNewChat(config: Partial<ChatViewConfig> = {}) {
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
  const screenWith = (overrides: Partial<ChatViewConfig>) => (
    <NewChat
      config={{
        sessionKey: 'user-1',
        layout: 'page',
        events: { onNewChat: vi.fn() },
        ...overrides,
      }}
      content={{ greeting: { title: 'Guten Morgen' }, starterPrompts: [] }}
    />
  );
  const rendered = render(screenWith(config), { wrapper });
  return {
    ...rendered,
    runtime,
    reconfigure: (overrides: Partial<ChatViewConfig>) =>
      rendered.rerender(screenWith(overrides)),
  };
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
  pendingCreation = false;
  mocks.request.mockImplementation(({ method, url }) => {
    const key = `${method} ${url}`;
    if (key === 'POST /threads' && pendingCreation) {
      return new Promise(() => undefined);
    }
    return key in API
      ? Promise.resolve(API[key])
      : Promise.reject(new Error(`Not served: ${key}`));
  });
  answerChatApi(mocks.request);
});

describe('NewChat', () => {
  it('shows no surface-specific feature and requests nothing for it without its data', async () => {
    renderNewChat();
    await composerReady();

    expect(screen.queryByTestId('new-chat-workspace-picker')).toBeNull();
    expect(screen.queryByTestId('new-chat-onboarding-hint')).toBeNull();
    expect(screen.queryByTestId('new-chat-unread-notifications')).toBeNull();
    expect(screen.queryByRole('button', { name: /pinnedSkills/ })).toBeNull();
    const urls = mocks.request.mock.calls.map(([config]) => config.url);
    expect(
      urls.filter((url) =>
        /notifications|release-notes|onboarding|skills|workspaces/.test(url),
      ),
    ).toEqual([]);
  });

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

  it('removes the workspace picker as soon as the start begins, so the workspace cannot change', async () => {
    pendingCreation = true;
    renderNewChat({
      workspaces: {
        items: [],
        selected: 'workspace-1',
        select: vi.fn(),
        moveThread: vi.fn(),
        create: vi.fn(),
      },
    });
    await composerReady();
    expect(screen.getByTestId('new-chat-workspace-picker')).toBeTruthy();

    fireEvent.change(screen.getByTestId('input'), {
      target: { value: 'Hallo' },
    });
    fireEvent.click(screen.getByTestId('send'));

    await waitFor(() =>
      expect(screen.queryByTestId('new-chat-workspace-picker')).toBeNull(),
    );
    expect(createdChat()).toMatchObject({ workspaceId: 'workspace-1' });
  });

  it('starts a non-anonymous profile chat on the stage model, whatever the composer selected', async () => {
    renderNewChat({
      onboarding: { hint: { stage: 'profile', modelId: 'memory-model' } },
    });
    await composerReady();
    fireEvent.click(screen.getByTestId('chat-anonymous-toggle'));

    fireEvent.click(screen.getByTestId('new-chat-onboarding-hint'));
    expect(requested('POST', '/threads')).toHaveLength(0);
    fireEvent.click(screen.getByTestId('onboarding-curtain-chapter'));

    await waitFor(() => expect(requested('POST', '/threads')).toHaveLength(1));
    expect(createdChat()).toEqual({
      modelId: 'memory-model',
      isAnonymous: false,
      origin: { kind: 'onboarding', stage: 'profile' },
    });
  });

  describe('welcome', () => {
    const welcomeHint = { stage: 'welcome', modelId: 'memory-model' } as const;
    const setupModel = (
      id: string,
      { enabled = false, locked = false } = {},
    ) => ({ id, name: id, provider: 'mistral' as const, enabled, locked });

    afterEach(() => vi.useRealTimers());

    it('starts the welcome chat on the stage model once the user moves on from the video, and marks the video seen', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const onSeen = vi.fn();
      renderNewChat({
        onboarding: {
          hint: welcomeHint,
          welcome: {
            userName: 'Anna Berger',
            orgName: 'Stadt Musterstadt',
            video: { src: '/welcome.mp4', onSeen },
          },
        },
      });
      await composerReady();

      await vi.advanceTimersByTimeAsync(5000);
      fireEvent.click(screen.getByTestId('onboarding-curtain-start'));
      expect(onSeen).toHaveBeenCalledOnce();
      fireEvent.click(screen.getByTestId('onboarding-curtain-chapter'));

      await waitFor(() =>
        expect(requested('POST', '/threads')).toHaveLength(1),
      );
      expect(createdChat()).toEqual({
        modelId: 'memory-model',
        isAnonymous: false,
        origin: { kind: 'onboarding', stage: 'welcome' },
      });
    });

    it("saves the admin's models and memory answer before the video, then starts the welcome chat", async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const saveModels = vi.fn().mockResolvedValue(undefined);
      const complete = vi.fn().mockResolvedValue(undefined);
      renderNewChat({
        onboarding: {
          hint: welcomeHint,
          welcome: {
            userName: 'Anna Berger',
            orgName: 'Stadt Musterstadt',
            video: { src: '/welcome.mp4', onSeen: vi.fn() },
            orgSetup: {
              models: [
                setupModel('sonnet', { enabled: true, locked: true }),
                setupModel('mistral', { enabled: true }),
                setupModel('gpt'),
              ],
              saveModels,
              complete,
            },
          },
        },
      });
      await composerReady();

      await vi.advanceTimersByTimeAsync(5000);
      fireEvent.click(screen.getByTestId('onboarding-setup-model-mistral'));
      fireEvent.click(screen.getByTestId('onboarding-setup-model-gpt'));
      fireEvent.click(screen.getByTestId('onboarding-setup-models-save'));
      expect(saveModels).toHaveBeenCalledWith(['sonnet', 'gpt']);

      fireEvent.click(await screen.findByTestId('onboarding-setup-memory-on'));
      expect(complete).toHaveBeenCalledWith(true);
      fireEvent.click(await screen.findByTestId('onboarding-curtain-start'));
      fireEvent.click(screen.getByTestId('onboarding-curtain-chapter'));

      await waitFor(() =>
        expect(requested('POST', '/threads')).toHaveLength(1),
      );
    });

    it('waits on the model step while the models are still loading instead of skipping the setup', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      renderNewChat({
        onboarding: {
          hint: welcomeHint,
          welcome: {
            userName: 'Anna Berger',
            orgName: null,
            video: { src: '/welcome.mp4', onSeen: vi.fn() },
            orgSetup: { models: null, saveModels: vi.fn(), complete: vi.fn() },
          },
        },
      });
      await composerReady();

      await vi.advanceTimersByTimeAsync(5000);

      expect(
        screen.getByTestId('onboarding-curtain').getAttribute('data-phase'),
      ).toBe('models');
      expect(
        screen
          .getByTestId('onboarding-setup-models-save')
          .hasAttribute('disabled'),
      ).toBe(true);
    });

    it('stays on the model step when saving fails, so the admin can retry', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      renderNewChat({
        onboarding: {
          hint: welcomeHint,
          welcome: {
            userName: 'Anna Berger',
            orgName: null,
            orgSetup: {
              models: [setupModel('sonnet', { enabled: true })],
              saveModels: vi.fn().mockRejectedValue(new Error('offline')),
              complete: vi.fn(),
            },
          },
        },
      });
      await composerReady();

      await vi.advanceTimersByTimeAsync(5000);
      fireEvent.click(screen.getByTestId('onboarding-setup-models-save'));

      await waitFor(() =>
        expect(
          screen
            .getByTestId('onboarding-setup-models-save')
            .hasAttribute('disabled'),
        ).toBe(false),
      );
      expect(screen.queryByTestId('onboarding-setup-memory-on')).toBeNull();
    });

    it('ends the welcome without a chat when the setup leaves no model to chat on', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      renderNewChat({
        onboarding: {
          hint: { stage: 'welcome', modelId: null },
          welcome: {
            userName: 'Anna Berger',
            orgName: null,
            orgSetup: {
              models: [setupModel('sonnet', { enabled: true })],
              saveModels: vi.fn().mockResolvedValue(undefined),
              complete: vi.fn().mockResolvedValue(undefined),
            },
          },
        },
      });
      await composerReady();

      await vi.advanceTimersByTimeAsync(5000);
      fireEvent.click(screen.getByTestId('onboarding-setup-models-save'));
      fireEvent.click(await screen.findByTestId('onboarding-setup-memory-off'));

      await waitFor(() =>
        expect(screen.queryByTestId('onboarding-curtain')).toBeNull(),
      );
      expect(requested('POST', '/threads')).toHaveLength(0);
    });

    // After a sign-in the route can show its cached data before the stage
    // has loaded again.
    it('opens the welcome when the stage only arrives after the first render', async () => {
      const { reconfigure } = renderNewChat({ onboarding: { hint: null } });
      await composerReady();
      expect(screen.queryByTestId('onboarding-curtain')).toBeNull();

      reconfigure({
        onboarding: {
          hint: welcomeHint,
          welcome: { userName: 'Anna Berger', orgName: null },
        },
      });

      expect(
        screen.getByTestId('onboarding-curtain').getAttribute('data-phase'),
      ).toBe('greeting');
    });

    it('leaves the user on the new chat with the hint to start later when they skip', async () => {
      renderNewChat({
        onboarding: {
          hint: welcomeHint,
          welcome: { userName: 'Anna Berger', orgName: null },
        },
      });
      await composerReady();

      fireEvent.click(screen.getByTestId('onboarding-curtain-skip'));

      await waitFor(() =>
        expect(screen.queryByTestId('onboarding-curtain')).toBeNull(),
      );
      expect(screen.getByTestId('new-chat-onboarding-hint')).toBeTruthy();
      expect(requested('POST', '/threads')).toHaveLength(0);
    });
  });

  it('starts a first-skill chat with the composer model and anonymous mode', async () => {
    renderNewChat({
      onboarding: { hint: { stage: 'first_skill', modelId: null } },
    });
    await composerReady();
    fireEvent.click(screen.getByTestId('chat-anonymous-toggle'));

    fireEvent.click(screen.getByTestId('new-chat-onboarding-hint'));

    await waitFor(() => expect(requested('POST', '/threads')).toHaveLength(1));
    expect(createdChat()).toEqual({
      modelId: model.id,
      isAnonymous: true,
      origin: { kind: 'onboarding', stage: 'first_skill' },
    });
  });
});
