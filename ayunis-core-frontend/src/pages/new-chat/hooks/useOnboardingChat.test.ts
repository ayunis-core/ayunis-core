import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NewChatOnboarding } from '@/pages/new-chat/model/new-chat-onboarding';
import { useOnboardingChat } from './useOnboardingChat';

const mocks = vi.hoisted(() => ({
  send: vi.fn(),
  selection: {
    model: { modelId: 'composer-model' },
    isAnonymous: true,
    canStart: true,
  },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@ayunis/chat/engine', () => ({
  useComposer: () => ({ kind: 'new', send: mocks.send }),
}));
vi.mock('@ayunis/chat/ui', () => ({
  useNewChat: () => ({ selection: mocks.selection }),
}));

/** What the onboarding chat was started with. */
function started() {
  const [start, , options] = mocks.send.mock.calls[0] as [
    Record<string, unknown>,
    unknown,
    { thread: unknown },
  ];
  return {
    modelId: start.modelId,
    isAnonymous: start.isAnonymous,
    thread: options.thread,
  };
}

beforeEach(() => vi.clearAllMocks());

describe('useOnboardingChat', () => {
  it('starts a non-anonymous profile chat on the stage model, whatever the composer selected', () => {
    const { result } = renderHook(() =>
      useOnboardingChat({
        hint: { stage: 'profile', modelId: 'memory-model' },
      }),
    );
    const chat = result.current.chat;
    if (!chat) throw new Error('No onboarding chat');

    act(() => result.current.requestOnboarding(chat));
    expect(result.current.curtain).toBe('chapter');
    expect(mocks.send).not.toHaveBeenCalled();
    act(() => result.current.startOnboarding(chat));

    expect(started()).toEqual({
      modelId: 'memory-model',
      isAnonymous: false,
      thread: { origin: { kind: 'onboarding', stage: 'profile' } },
    });
  });

  it('starts a first-skill chat with the composer model and anonymous mode', () => {
    const { result } = renderHook(() =>
      useOnboardingChat({ hint: { stage: 'first_skill', modelId: null } }),
    );
    const chat = result.current.chat;
    if (!chat) throw new Error('No onboarding chat');

    act(() => result.current.requestOnboarding(chat));

    expect(started()).toEqual({
      modelId: 'composer-model',
      isAnonymous: true,
      thread: { origin: { kind: 'onboarding', stage: 'first_skill' } },
    });
  });

  // After a sign-in the route can show its cached data before the stage
  // has loaded again.
  it('opens the welcome when the stage only arrives after the first render', () => {
    const initialProps: NewChatOnboarding = { hint: null };
    const { result, rerender } = renderHook(
      (onboarding: NewChatOnboarding) => useOnboardingChat(onboarding),
      { initialProps },
    );
    expect(result.current.curtain).toBeNull();

    rerender({
      hint: { stage: 'welcome', modelId: 'memory-model' },
      welcome: { userName: 'Anna Berger', orgName: null },
    });

    expect(result.current.curtain).toBe('greeting');
  });
});
