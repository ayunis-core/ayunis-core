import { useEffect, useRef, useState } from 'react';
import { useShowcaseStill } from './showcase-motion';

export type ChatStage = 'typing' | 'thinking' | 'answer' | 'sent';

export function useChatPlay(prompt: string, active: boolean, startDelayMs = 0) {
  const still = useShowcaseStill();
  const [stage, setStage] = useState<ChatStage>(still ? 'sent' : 'typing');
  const [typed, setTyped] = useState(still ? prompt : '');
  const timer = useRef<number>(0);

  useEffect(() => {
    if (still || !active) {
      return;
    }
    let char = 0;
    let phase: ChatStage = 'typing';

    const run = () => {
      if (phase === 'typing' && char < prompt.length) {
        char += 1;
        setTyped(prompt.slice(0, char));
        timer.current = window.setTimeout(
          run,
          char >= prompt.length ? 700 : 42,
        );
      } else if (phase === 'typing') {
        phase = 'thinking';
        setStage('thinking');
        timer.current = window.setTimeout(run, 1800);
      } else if (phase === 'thinking') {
        phase = 'answer';
        setStage('answer');
        timer.current = window.setTimeout(run, 2000);
      } else if (phase === 'answer') {
        phase = 'sent';
        setStage('sent');
      }
    };

    const resetFrame = requestAnimationFrame(() => {
      setStage('typing');
      setTyped('');
    });
    timer.current = window.setTimeout(run, startDelayMs);
    return () => {
      cancelAnimationFrame(resetFrame);
      window.clearTimeout(timer.current);
    };
  }, [active, prompt, still, startDelayMs]);

  if (still) {
    return { stage: 'sent' as const, typed: prompt };
  }
  return { stage, typed };
}
