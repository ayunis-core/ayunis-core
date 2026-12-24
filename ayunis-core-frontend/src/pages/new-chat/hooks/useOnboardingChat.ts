import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  useComposer,
  type ChatStartOptions,
  type NewChatStart,
  type NewThreadComposer,
} from '@ayunis/chat/engine';
import {
  onboardingChat,
  writesProfile,
  type OnboardingChat,
} from '@ayunis/chat/pieces';
import { useNewChat } from '@ayunis/chat/ui';
import type { NewChatOnboarding } from '@/pages/new-chat/model/new-chat-onboarding';

type CurtainStart = 'greeting' | 'chapter';

function useNewChatComposer(): NewThreadComposer {
  const composer = useComposer();
  if (composer.kind !== 'new') throw new Error('Not a new chat');
  return composer;
}

/** The value, or the last one it had while it is undefined. */
function useLastDefined<T>(value: T | undefined): T | undefined {
  const [last, setLast] = useState(value);
  if (value !== undefined && value !== last) setLast(value);
  return value ?? last;
}

/** A new user is welcomed full screen until they start a chat. */
function initialCurtain({
  hint,
  welcome,
}: NewChatOnboarding): CurtainStart | null {
  return hint?.stage === 'welcome' && welcome ? 'greeting' : null;
}

/**
 * The welcome opens once per visit, also when the stage only arrives after the
 * first render, e.g. while the route shows cached data and reloads it.
 */
function useCurtain(onboarding: NewChatOnboarding) {
  const [curtain, setCurtain] = useState(() => initialCurtain(onboarding));
  const [opened, setOpened] = useState(curtain !== null);
  const due = initialCurtain(onboarding);
  if (!opened && due) {
    setOpened(true);
    setCurtain(due);
  }
  return {
    curtain,
    open: (start: CurtainStart) => {
      setOpened(true);
      setCurtain(start);
    },
    close: () => setCurtain(null),
  };
}

function ignoreSourceStatus() {
  return undefined;
}

/**
 * The chat the onboarding offers on the new chat, and the full-screen
 * curtain that welcomes a new user or leads into a profile chat.
 */
export function useOnboardingChat(onboarding: NewChatOnboarding) {
  const { t } = useTranslation('chat');
  const composer = useNewChatComposer();
  const { selection } = useNewChat();
  const { curtain, open, close } = useCurtain(onboarding);
  // The stage can move on while the welcome is open, e.g. once the admin's
  // setup leaves no model to chat on; the welcome still finishes.
  const welcome = useLastDefined(onboarding.welcome);
  const { hint } = onboarding;
  function startOnboarding({ stage, model, isAnonymous }: OnboardingChat) {
    const start: NewChatStart = {
      text: t(`newChat.onboardingHint.${stage}.message`),
      ...model,
      isAnonymous,
      sources: [],
      onSourceStatus: ignoreSourceStatus,
    };
    const options: ChatStartOptions = {
      thread: { origin: { kind: 'onboarding', stage } },
    };
    composer.send(start, undefined, options);
  }
  // A chat that gets to know the user opens with the curtain's transition.
  function requestOnboarding(chat: OnboardingChat) {
    if (writesProfile(chat.stage)) open('chapter');
    else startOnboarding(chat);
  }
  return {
    chat: hint ? onboardingChat(hint, selection) : null,
    curtain,
    welcome,
    closeCurtain: close,
    startOnboarding,
    requestOnboarding,
  };
}

export type OnboardingChatState = ReturnType<typeof useOnboardingChat>;
