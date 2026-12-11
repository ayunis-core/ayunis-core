import { useEffect, useEffectEvent, useRef, useState } from 'react';

export type OnboardingCurtainStart = 'greeting' | 'chapter';

type OnboardingCurtainStep = 'models' | 'memory' | 'video';

export type OnboardingCurtainPhase =
  OnboardingCurtainStart | OnboardingCurtainStep | 'leaving';

/** Long enough for the greeting's entrance (onboarding-curtain.css) to settle and be read. */
const GREETING_MS = 4200;
const CHAPTER_MS = 2800;
/** Matches --onboarding-curtain-leave-duration in onboarding-curtain.css */
const LEAVE_MS = 700;

interface OnboardingCurtainOptions {
  readonly start: OnboardingCurtainStart;
  readonly hasSetup: boolean;
  readonly hasVideo: boolean;
  /** Whether a chat can start; without one the curtain leaves instead of the chapter. */
  readonly canChat: boolean;
  /** Starts the chat; called once, as the curtain begins to leave. */
  readonly onStart: () => void;
  readonly onDone: () => void;
}

function useTimer(active: boolean, ms: number, callback: () => void) {
  const fire = useEffectEvent(callback);
  useEffect(() => {
    if (!active) return;
    const timeoutId = window.setTimeout(fire, ms);
    return () => window.clearTimeout(timeoutId);
  }, [active, ms]);
}

function stepsAfterGreeting({
  hasSetup,
  hasVideo,
}: Pick<OnboardingCurtainOptions, 'hasSetup' | 'hasVideo'>) {
  const steps: OnboardingCurtainStep[] = hasSetup ? ['models', 'memory'] : [];
  return hasVideo ? [...steps, 'video' as const] : steps;
}

/**
 * The welcome's steps: the greeting fades into the admin's setup and the video
 * when there are any, the chapter title holds briefly before the chat starts
 * underneath, and the curtain leaves either way.
 */
export function useOnboardingCurtain(options: OnboardingCurtainOptions) {
  const { start, canChat, onStart, onDone } = options;
  const [phase, setPhase] = useState<OnboardingCurtainPhase>(start);
  // The phase updates after render, so a click and the timer could both pass it.
  const started = useRef(false);
  const steps = stepsAfterGreeting(options);
  const next = (): OnboardingCurtainPhase => {
    const index = steps.findIndex((step) => step === phase) + 1;
    return steps.at(index) ?? (canChat ? 'chapter' : 'leaving');
  };

  function begin() {
    if (phase !== 'chapter' || started.current) return;
    started.current = true;
    onStart();
    setPhase('leaving');
  }

  useTimer(phase === 'greeting' && steps.length > 0, GREETING_MS, () =>
    setPhase(next()),
  );
  useTimer(phase === 'chapter', CHAPTER_MS, begin);
  useTimer(phase === 'leaving', LEAVE_MS, onDone);

  return {
    phase,
    /** Whether the greeting waits for the user instead of moving on by itself. */
    greetingWaits: steps.length === 0,
    advance: () => setPhase(next()),
    begin,
    skip: () => setPhase('leaving'),
  };
}
