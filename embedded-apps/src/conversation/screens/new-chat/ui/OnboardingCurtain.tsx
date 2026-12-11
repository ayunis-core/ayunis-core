import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import type {
  ChatOnboardingOrgSetup,
  ChatOnboardingVideo,
  ChatOnboardingWelcome,
} from '@/conversation/shared/config/chat-config.ts';
import { AycWordmark } from '@/conversation/features/model-presentation/index.ts';
import {
  useOnboardingCurtain,
  type OnboardingCurtainStart,
} from '@/conversation/screens/new-chat/model/use-onboarding-curtain.ts';
import { useLastDefined } from '@/conversation/screens/new-chat/model/use-last-defined.ts';
import NewChatBackdrop from '@/conversation/screens/new-chat/ui/NewChatBackdrop';
import { OnboardingSetupModels } from '@/conversation/screens/new-chat/ui/OnboardingSetupModels';
import { OnboardingSetupMemory } from '@/conversation/screens/new-chat/ui/OnboardingSetupMemory';
import '@/conversation/screens/new-chat/ui/onboarding-curtain.css';

interface OnboardingCurtainProps {
  readonly start: OnboardingCurtainStart;
  readonly welcome?: ChatOnboardingWelcome;
  /** Whether a chat can start; without one the welcome ends after its last step. */
  readonly canChat: boolean;
  readonly onStart: () => void;
  readonly onDone: () => void;
}

function Greeting({
  welcome,
  onContinue,
}: Readonly<{ welcome: ChatOnboardingWelcome; onContinue?: () => void }>) {
  const { t } = useTranslation('chat');
  return (
    <section className="onboarding-curtain__screen onboarding-curtain__greeting">
      <AycWordmark className="onboarding-curtain__mark" />
      <div className="onboarding-curtain__text">
        <h1 className="onboarding-curtain__title">
          {t('newChat.onboardingWelcome.greeting', { name: welcome.userName })}
        </h1>
        {welcome.orgName && (
          <p className="onboarding-curtain__subtitle">{welcome.orgName}</p>
        )}
      </div>
      {onContinue && (
        <Button size="lg" onClick={onContinue}>
          {t('newChat.onboardingWelcome.start')}
          <ArrowRight />
        </Button>
      )}
    </section>
  );
}

function Video({
  video,
  onContinue,
}: Readonly<{ video: ChatOnboardingVideo; onContinue: () => void }>) {
  const { t } = useTranslation('chat');
  const title = t('newChat.onboardingWelcome.video.title');
  return (
    <section className="onboarding-curtain__screen onboarding-curtain__video">
      <div className="onboarding-curtain__text">
        <h2 className="onboarding-curtain__title">{title}</h2>
        <p className="onboarding-curtain__subtitle">
          {t('newChat.onboardingWelcome.video.description')}
        </p>
      </div>
      <div className="onboarding-curtain__player">
        <video
          src={video.src}
          title={title}
          aria-label={title}
          controls
          playsInline
          preload="metadata"
        >
          {video.captions && (
            <track
              default
              kind="captions"
              src={video.captions.src}
              srcLang={video.captions.srcLang}
              label={video.captions.label}
            />
          )}
        </video>
      </div>
      <Button
        size="lg"
        onClick={onContinue}
        data-testid="onboarding-curtain-start"
      >
        {t('newChat.onboardingWelcome.video.start')}
        <ArrowRight />
      </Button>
    </section>
  );
}

function Chapter({ onContinue }: Readonly<{ onContinue: () => void }>) {
  const { t } = useTranslation('chat');
  return (
    <button
      type="button"
      className="onboarding-curtain__screen onboarding-curtain__chapter"
      onClick={onContinue}
      data-testid="onboarding-curtain-chapter"
    >
      <h2 className="onboarding-curtain__title onboarding-curtain__title--chapter">
        {t('newChat.onboardingWelcome.chapter.lead')}{' '}
        <span className="onboarding-curtain__shimmer">
          {t('newChat.onboardingWelcome.chapter.highlight')}
        </span>
      </h2>
    </button>
  );
}

function SkipButton({ onSkip }: Readonly<{ onSkip: () => void }>) {
  const { t } = useTranslation('chat');
  return (
    <div className="onboarding-curtain__skip">
      <Button
        variant="ghost"
        onClick={onSkip}
        data-testid="onboarding-curtain-skip"
      >
        {t('newChat.onboardingWelcome.skip')}
      </Button>
    </div>
  );
}

type Curtain = ReturnType<typeof useOnboardingCurtain>;

function SetupScreen({
  phase,
  setup,
  onDone,
}: Readonly<{
  phase: 'models' | 'memory';
  setup: ChatOnboardingOrgSetup;
  onDone: () => void;
}>) {
  return phase === 'models' ? (
    <OnboardingSetupModels setup={setup} onDone={onDone} />
  ) : (
    <OnboardingSetupMemory setup={setup} onDone={onDone} />
  );
}

function CurtainScreen({
  curtain,
  welcome,
  setup,
  video,
  onLeaveVideo,
}: Readonly<{
  curtain: Curtain;
  welcome?: ChatOnboardingWelcome;
  setup?: ChatOnboardingOrgSetup;
  video?: ChatOnboardingVideo;
  onLeaveVideo: (next: () => void) => void;
}>) {
  const { phase, advance } = curtain;
  switch (phase) {
    case 'greeting':
      return welcome ? (
        <Greeting
          welcome={welcome}
          onContinue={curtain.greetingWaits ? advance : undefined}
        />
      ) : null;
    case 'models':
    case 'memory':
      return setup ? (
        <SetupScreen phase={phase} setup={setup} onDone={advance} />
      ) : null;
    case 'video':
      return video ? (
        <Video video={video} onContinue={() => onLeaveVideo(advance)} />
      ) : null;
    case 'chapter':
      return <Chapter onContinue={curtain.begin} />;
    default:
      return null;
  }
}

/**
 * Full screen over the whole app: the new user's welcome, or the short
 * transition before a profile chat. The chat starts underneath as the
 * curtain leaves.
 */
export function OnboardingCurtain({
  start,
  welcome,
  canChat,
  onStart,
  onDone,
}: Readonly<OnboardingCurtainProps>) {
  const video = welcome?.video;
  // Finishing the setup ends it for the stage, but not for this welcome.
  const setup = useLastDefined(welcome?.orgSetup);
  const curtain = useOnboardingCurtain({
    start,
    hasSetup: Boolean(setup),
    hasVideo: Boolean(video),
    canChat,
    onStart,
    onDone,
  });
  const { phase } = curtain;
  const leaveVideo = (next: () => void) => {
    video?.onSeen();
    next();
  };
  const skip = () =>
    phase === 'video' ? leaveVideo(curtain.skip) : curtain.skip();

  return createPortal(
    <div
      className="onboarding-curtain bg-background text-foreground"
      data-phase={phase}
      data-testid="onboarding-curtain"
    >
      <NewChatBackdrop />
      <CurtainScreen
        curtain={curtain}
        welcome={welcome}
        setup={setup}
        video={video}
        onLeaveVideo={leaveVideo}
      />
      {phase !== 'chapter' && phase !== 'leaving' && (
        <SkipButton onSkip={skip} />
      )}
    </div>,
    document.body,
  );
}
