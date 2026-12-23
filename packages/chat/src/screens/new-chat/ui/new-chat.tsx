import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';
import { useTranslation } from 'react-i18next';
import type {
  ChatSkills,
  ChatViewConfig,
} from '#/shared/config/chat-config.ts';
import {
  useComposerEnvironment,
  StartComposer,
  type NewChatSelection,
  type StartComposerHandle,
} from '#/widgets/composer/index.ts';
import { AcademyGateNotice } from '#/features/model-presentation/index.ts';
import { OnboardingHint } from './OnboardingHint';
import { OnboardingCurtain } from './OnboardingCurtain';
import { PinnedSkills } from './PinnedSkills';
import { NewChatLayout, type NewChatPhase } from './new-chat-layout';
import { startOptionsFrom } from './new-chat-composer';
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
  useCreatedThreadReport,
  type CreatedThreadReport,
} from '#/screens/new-chat/model/use-created-thread-report.ts';
import {
  ThreadProvider,
  useComposer,
  useThread,
  type ChatStartOptions,
  type NewChatStart,
  type NewThreadComposer,
} from '#/engine/index.ts';
import { WorkspacePicker } from '#/features/workspaces/index.ts';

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

/** --new-chat-settle-duration plus --new-chat-disclaimer-fade-duration, plus a frame. */
const NEW_CHAT_SETTLE_MS = 1450 + 900 + 80;

const NO_SELECTION: NewChatSelection = {
  model: null,
  isAnonymous: false,
  canStart: false,
};

/**
 * A chat that doesn't exist yet: greeting, starters and composer, plus the
 * features whose data the surface passes. Sending creates the chat, which
 * `events.onThreadCreated` reports once the new chat has settled.
 */
export function NewChat(props: NewChatProps) {
  const { config } = props;
  const report = useCreatedThreadReport(
    config.layout === 'page' ? NEW_CHAT_SETTLE_MS : 0,
    config.events.onThreadCreated,
  );
  return (
    <ThreadProvider
      key={config.sessionKey}
      threadId={null}
      draftKey={props.draftKey}
      messageContext={config.messageContext}
      onThreadCreated={report.created}
    >
      <NewChatSession {...props} report={report} />
    </ThreadProvider>
  );
}

type SessionProps = NewChatProps & { readonly report: CreatedThreadReport };

function useNewChatComposer(): NewThreadComposer {
  const composer = useComposer();
  if (composer.kind !== 'new') throw new Error('Not a new chat');
  return composer;
}

/** The chat's start: busy from the send until the chat replaced the view. */
function useChatStart(report: CreatedThreadReport) {
  const composer = useNewChatComposer();
  const thread = useThread();
  const { cancel } = report;
  const status = thread.kind === 'new' ? thread.status : 'idle';
  useEffect(() => {
    if (status === 'idle') cancel();
  }, [status, cancel]);
  return {
    busy: composer.busy,
    composer,
    start(
      start: NewChatStart,
      options: ChatStartOptions,
      accepted?: () => void,
    ) {
      report.begin();
      composer.send(start, accepted, options);
    },
    stop(this: void) {
      // Before the status changes, so a settle ending meanwhile can't report it.
      cancel();
      composer.stop();
    },
  };
}

function useBackdropPhase() {
  const [phase, setPhase] = useState<NewChatPhase>('idle');
  const hide = useCallback(() => setPhase('hidden'), []);
  // Once a start began, the backdrop does not come back.
  const exit = () =>
    setPhase((current) => (current === 'idle' ? 'exiting' : current));
  return { phase, exit, hide };
}

function usePrefill(
  composer: RefObject<StartComposerHandle | null>,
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

function useNewChatOnboarding(
  config: ChatViewConfig,
  start: (start: NewChatStart, options: ChatStartOptions) => void,
) {
  const { t } = useTranslation('chat');
  const { curtain, open, close } = useCurtain(config);
  // The stage can move on while the welcome is open, e.g. once the admin's
  // setup leaves no model to chat on; the welcome still finishes.
  const welcome = useLastDefined(config.onboarding?.welcome);
  function startOnboarding({ stage, model, isAnonymous }: OnboardingChat) {
    start(
      {
        text: t(`newChat.onboardingHint.${stage}.message`),
        ...model,
        isAnonymous,
        sources: [],
        onSourceStatus: ignoreSourceStatus,
      },
      { thread: { origin: { kind: 'onboarding', stage } } },
    );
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
    curtain,
    welcome,
    closeCurtain: close,
    startOnboarding,
    requestOnboarding,
  };
}

function ignoreSourceStatus() {
  return undefined;
}

function useNewChat(props: SessionProps) {
  const { config } = props;
  const [selection, setSelection] = useState(NO_SELECTION);
  const backdrop = useBackdropPhase();
  const chat = useChatStart(props.report);
  function start(
    start: NewChatStart,
    options: ChatStartOptions,
    accepted?: () => void,
  ) {
    backdrop.exit();
    chat.start(start, options, accepted);
  }
  const hint = config.onboarding?.hint;
  return {
    chat,
    backdrop,
    selection,
    setSelection,
    start,
    onboarding: hint ? onboardingChat(hint, selection) : null,
    ...useNewChatOnboarding(config, start),
  };
}

type NewChatState = ReturnType<typeof useNewChat>;

function NewChatLeading({
  config,
  state,
}: Readonly<{ config: ChatViewConfig; state: NewChatState }>) {
  const environment = useComposerEnvironment();
  const { workspaces, events, tourTargets } = config;
  const { onNavigate } = events;
  const { busy } = state.chat;
  const { onboarding } = state;
  return (
    <>
      {workspaces && !busy && (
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
      {environment.academyGated && (
        <AcademyGateNotice
          className="mb-2"
          onOpenAcademy={
            onNavigate ? () => onNavigate({ kind: 'academy' }) : undefined
          }
        />
      )}
      {onboarding && !busy && (
        <OnboardingHint
          className="mb-2"
          stage={onboarding.stage}
          disabled={environment.academyGated}
          onStart={() => state.requestOnboarding(onboarding)}
        />
      )}
    </>
  );
}

function NewChatPinnedSkills({
  config,
  busy,
}: Readonly<{ config: ChatViewConfig; busy: boolean }>) {
  const pinned = config.skills?.pinned;
  if (!pinned) return null;
  return (
    <TourTarget name={config.tourTargets?.pinnedSkills} settles>
      <PinnedSkills
        skills={pinned.items}
        status={pinned.status}
        helpUrl={pinned.helpUrl}
        selectedId={config.skills?.selected?.id}
        disabled={busy}
        onSelect={pinned.select}
      />
    </TourTarget>
  );
}

function NewChatComposerArea({
  props,
  state,
  composer,
}: Readonly<{
  props: SessionProps;
  state: NewChatState;
  composer: RefObject<StartComposerHandle | null>;
}>) {
  const { config } = props;
  const { chat } = state;
  return (
    <StartComposer
      ref={composer}
      config={{ ...config, skills: lockedSkills(config.skills, chat.busy) }}
      draft={chat.composer.draft}
      initialModel={props.prefill?.model}
      busy={chat.busy}
      onStart={(start, accepted) =>
        state.start(
          start,
          startOptionsFrom(config, {
            workspaceId: config.workspaces?.selected ?? undefined,
          }),
          accepted,
        )
      }
      onStop={chat.stop}
      onSelectionChange={state.setSelection}
    />
  );
}

function NewChatCurtain({ state }: Readonly<{ state: NewChatState }>) {
  const { curtain, onboarding } = state;
  if (!curtain) return null;
  return (
    <OnboardingCurtain
      start={curtain}
      welcome={state.welcome}
      canChat={Boolean(onboarding)}
      onStart={() => onboarding && state.startOnboarding(onboarding)}
      onDone={state.closeCurtain}
    />
  );
}

function NewChatSession(props: SessionProps) {
  const { config, content } = props;
  const { t } = useTranslation('chat');
  const composer = useRef<StartComposerHandle>(null);
  const state = useNewChat(props);
  const { chat, backdrop } = state;
  usePrefill(composer, props.prefill);
  return (
    <>
      <NewChatCurtain state={state} />
      <NewChatLayout
        layout={config.layout}
        title={content.greeting.title}
        subtitle={content.greeting.subtitle}
        starters={content.starterPrompts.map(({ label, prompt }) => ({
          label,
          disabled: chat.busy || !state.selection.canStart,
          onSelect: () => composer.current?.sendMessage(prompt),
        }))}
        leading={<NewChatLeading config={config} state={state} />}
        composer={
          <NewChatComposerArea
            props={props}
            state={state}
            composer={composer}
          />
        }
        supporting={
          config.productUpdates && (
            <UnreadUpdatesPanel
              updates={config.productUpdates}
              links={config.events}
              isCollapsed={chat.busy}
            />
          )
        }
        extras={<NewChatPinnedSkills config={config} busy={chat.busy} />}
        privacyHint={t('newChat.privacyHint')}
        disclaimer={t('chat.inputDisclaimer')}
        isSettling={chat.busy}
        backdropPhase={backdrop.phase}
        onBackdropExitComplete={backdrop.hide}
      />
    </>
  );
}
