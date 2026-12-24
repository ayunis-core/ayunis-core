import { useEffect, useState, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  ChatSkills,
  ChatViewConfig,
} from '#/shared/config/chat-config.ts';
import { OnboardingHint } from './OnboardingHint';
import { OnboardingCurtain } from './OnboardingCurtain';
import { PinnedSkills } from './PinnedSkills';
import {
  onboardingChat,
  writesProfile,
  type OnboardingChat,
} from '#/screens/new-chat/model/new-chat-onboarding.ts';
import type { OnboardingCurtainStart } from '#/screens/new-chat/model/use-onboarding-curtain.ts';
import { useLastDefined } from '#/screens/new-chat/model/use-last-defined.ts';
import { UnreadUpdatesPanel } from './new-chat-updates';
import { TourTarget } from '#/shared/ui/tour-target.tsx';
import {
  useComposer,
  useComposerEnvironment,
  type ChatStartOptions,
  type NewChatStart,
  type NewThreadComposer,
} from '#/engine/index.ts';
import { WorkspacePicker } from '#/features/workspaces/index.ts';
import type { NewChatComposerHandle } from '#/parts/composer/index.ts';
import { NewChat as Start, useNewChat } from '#/parts/new-chat/index.ts';
import { Notices } from '#/parts/notices/index.ts';
import {
  ConfiguredComposer,
  startOptionsFrom,
} from '#/screens/composer/index.ts';

/** What the new chat says before the user writes. */
export interface NewChatContent {
  readonly greeting: { readonly title: string; readonly subtitle?: string };
  /** Each sends its prompt as the first message. */
  readonly starterPrompts: readonly {
    readonly label: string;
    readonly prompt: string;
  }[];
}

/** What the new chat opens with, e.g. from the link that opened it. */
export interface NewChatPrefill {
  /** A model id or `mode:<mode>` preferred over the user's default. */
  readonly model?: string;
  readonly message?: string;
  readonly files?: readonly File[];
}

export interface NewChatProps {
  /** The new chat runs no client tools; a config that has them is fine. */
  readonly config: ChatViewConfig;
  readonly content: NewChatContent;
  /** Keeps the unsent message under this key. */
  readonly draftKey?: string;
  readonly prefill?: NewChatPrefill;
}

/**
 * A chat that doesn't exist yet: greeting, starters and composer, plus the
 * features whose data the surface passes. Sending creates the chat, which
 * `events.onThreadCreated` reports once the new chat has settled.
 */
export function NewChat(props: NewChatProps) {
  const { config } = props;
  return (
    <Start.Root
      key={config.sessionKey}
      layout={config.layout}
      draftKey={props.draftKey}
      messageContext={config.messageContext}
      onThreadCreated={config.events.onThreadCreated}
    >
      <NewChatSession {...props} />
    </Start.Root>
  );
}

function useNewChatComposer(): NewThreadComposer {
  const composer = useComposer();
  if (composer.kind !== 'new') throw new Error('Not a new chat');
  return composer;
}

function usePrefill(
  composer: RefObject<NewChatComposerHandle | null>,
  prefill: NewChatPrefill | undefined,
) {
  const message = prefill?.message;
  const files = prefill?.files;
  useEffect(() => {
    if (message) composer.current?.setMessage(message);
  }, [composer, message]);
  useEffect(() => {
    if (files?.length) composer.current?.addFiles([...files]);
  }, [composer, files]);
}

/** A pick can't change while the chat starts with it. */
function lockedSkills(
  skills: ChatSkills | undefined,
  busy: boolean,
): ChatSkills | undefined {
  if (!skills) return undefined;
  return {
    ...skills,
    clear: () => {
      if (!busy) skills.clear();
    },
  };
}

/** A new user is welcomed full screen until they start a chat. */
function initialCurtain({
  layout,
  onboarding,
}: ChatViewConfig): OnboardingCurtainStart | null {
  const welcomes = onboarding?.hint?.stage === 'welcome' && onboarding.welcome;
  return layout === 'page' && welcomes ? 'greeting' : null;
}

/**
 * The welcome opens once per visit, also when the stage only arrives after the
 * first render, e.g. while the route shows cached data and reloads it.
 */
function useCurtain(config: ChatViewConfig) {
  const [curtain, setCurtain] = useState(() => initialCurtain(config));
  const [opened, setOpened] = useState(curtain !== null);
  const due = initialCurtain(config);
  if (!opened && due) {
    setOpened(true);
    setCurtain(due);
  }
  return {
    curtain,
    open: (start: OnboardingCurtainStart) => {
      setOpened(true);
      setCurtain(start);
    },
    close: () => setCurtain(null),
  };
}

function ignoreSourceStatus() {
  return undefined;
}

function useNewChatOnboarding(config: ChatViewConfig) {
  const { t } = useTranslation('chat');
  const composer = useNewChatComposer();
  const { selection } = useNewChat();
  const { curtain, open, close } = useCurtain(config);
  // The stage can move on while the welcome is open, e.g. once the admin's
  // setup leaves no model to chat on; the welcome still finishes.
  const welcome = useLastDefined(config.onboarding?.welcome);
  const hint = config.onboarding?.hint;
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
  function requestOnboarding(onboarding: OnboardingChat) {
    if (config.layout === 'page' && writesProfile(onboarding.stage)) {
      open('chapter');
    } else {
      startOnboarding(onboarding);
    }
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

type Onboarding = ReturnType<typeof useNewChatOnboarding>;

function NewChatLeading({
  config,
  onboarding,
}: Readonly<{ config: ChatViewConfig; onboarding: Onboarding }>) {
  const { settling } = useNewChat();
  const { academyGated } = useComposerEnvironment();
  const { workspaces, events, tourTargets } = config;
  const { onNavigate } = events;
  const { chat } = onboarding;
  return (
    <>
      {workspaces && !settling && (
        <div className="mb-1.5 flex justify-start">
          <WorkspacePicker
            workspaces={workspaces.items}
            selectedId={workspaces.selected}
            onSelect={workspaces.select}
            onCreate={() => workspaces.create()}
            tourTarget={tourTargets?.workspace}
          />
        </div>
      )}
      <Notices.AcademyGate
        className="mb-2"
        onOpenAcademy={
          onNavigate ? () => onNavigate({ kind: 'academy' }) : undefined
        }
      />
      {chat && !settling && (
        <OnboardingHint
          className="mb-2"
          stage={chat.stage}
          disabled={academyGated}
          onStart={() => onboarding.requestOnboarding(chat)}
        />
      )}
    </>
  );
}

function NewChatPinnedSkills({ config }: Readonly<{ config: ChatViewConfig }>) {
  const { settling } = useNewChat();
  const pinned = config.skills?.pinned;
  if (!pinned) return null;
  return (
    <TourTarget name={config.tourTargets?.pinnedSkills} settles>
      <PinnedSkills
        skills={pinned.items}
        status={pinned.status}
        helpUrl={pinned.helpUrl}
        selectedId={config.skills?.selected?.id}
        disabled={settling}
        onSelect={pinned.select}
      />
    </TourTarget>
  );
}

function NewChatCurtain({ onboarding }: Readonly<{ onboarding: Onboarding }>) {
  const { curtain, chat } = onboarding;
  if (!curtain) return null;
  return (
    <OnboardingCurtain
      start={curtain}
      welcome={onboarding.welcome}
      canChat={Boolean(chat)}
      onStart={() => chat && onboarding.startOnboarding(chat)}
      onDone={onboarding.closeCurtain}
    />
  );
}

function NewChatStarters({ content }: Readonly<{ content: NewChatContent }>) {
  if (content.starterPrompts.length === 0) return null;
  return (
    <Start.Starters>
      {content.starterPrompts.map(({ label, prompt }) => (
        <Start.Starter key={label} prompt={prompt}>
          {label}
        </Start.Starter>
      ))}
    </Start.Starters>
  );
}

function NewChatSession(props: NewChatProps) {
  const { config, content } = props;
  const { composer, settling } = useNewChat();
  const onboarding = useNewChatOnboarding(config);
  usePrefill(composer, props.prefill);
  return (
    <>
      <NewChatCurtain onboarding={onboarding} />
      <Start.Backdrop />
      <Start.Stage>
        <Start.Greeting
          title={content.greeting.title}
          subtitle={content.greeting.subtitle}
        />
        <NewChatStarters content={content} />
        <Start.ComposerStack>
          <NewChatLeading config={config} onboarding={onboarding} />
          <ConfiguredComposer
            config={{
              ...config,
              skills: lockedSkills(config.skills, settling),
            }}
            initialModel={props.prefill?.model}
            startOptions={startOptionsFrom(config, {
              workspaceId: config.workspaces?.selected ?? undefined,
            })}
          />
        </Start.ComposerStack>
        {config.productUpdates && (
          <UnreadUpdatesPanel
            updates={config.productUpdates}
            links={config.events}
            isCollapsed={settling}
          />
        )}
        <Start.Dock>
          <NewChatPinnedSkills config={config} />
        </Start.Dock>
      </Start.Stage>
    </>
  );
}
