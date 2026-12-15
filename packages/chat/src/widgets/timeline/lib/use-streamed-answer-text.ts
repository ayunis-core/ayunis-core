import { useEffect, useState, useSyncExternalStore } from 'react';

const REVEAL_INTERVAL_MS = 90;
const CATCH_UP_STEPS = 11;
const MIN_STEP_LENGTH = 14;
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

interface Reveal {
  target: string;
  end: number;
  step: number;
  enabled: boolean;
}

export function useStreamedAnswerText(text: string, isStreaming: boolean) {
  const reducedMotion = useSyncExternalStore(
    isStreaming ? subscribeToReducedMotion : skipSubscription,
    isStreaming ? prefersReducedMotion : () => true,
    () => true,
  );
  const enabled = isStreaming && !reducedMotion;
  const [reveal, setReveal] = useState(() => startReveal(text, 0, enabled));

  if (reveal.target !== text || reveal.enabled !== enabled) {
    const appendsText = reveal.enabled && text.startsWith(reveal.target);
    setReveal(
      startReveal(text, appendsText ? reveal.end : text.length, enabled),
    );
  }

  // Incoming snapshots must neither advance nor restart the reveal clock.
  const pending = enabled && reveal.end < text.length;
  useEffect(() => {
    if (!pending) return;
    const timer = window.setInterval(() => {
      setReveal(advance);
    }, REVEAL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [pending]);

  return {
    visibleText: enabled ? text.slice(0, reveal.end) : text,
    animate: enabled,
  };
}

function startReveal(target: string, from: number, enabled: boolean): Reveal {
  if (!enabled) return { target, end: target.length, step: 0, enabled };
  const step = Math.max(
    MIN_STEP_LENGTH,
    Math.ceil((target.length - from) / CATCH_UP_STEPS),
  );
  const end = from || wordEnd(target, MIN_STEP_LENGTH);
  return { target, end, step, enabled };
}

function advance(reveal: Reveal): Reveal {
  return { ...reveal, end: wordEnd(reveal.target, reveal.end + reveal.step) };
}

function wordEnd(text: string, offset: number) {
  const end = Math.min(offset, text.length);
  // Keep contiguous Markdown tokens and Unicode characters together.
  const restOfWord = /^\S*/u.exec(text.slice(end))?.[0].length ?? 0;
  return end + restOfWord;
}

function skipSubscription() {
  return () => undefined;
}

function prefersReducedMotion() {
  return window.matchMedia?.(REDUCED_MOTION_QUERY).matches ?? false;
}

function subscribeToReducedMotion(onChange: () => void) {
  const query = window.matchMedia?.(REDUCED_MOTION_QUERY);
  query?.addEventListener('change', onChange);
  return () => query?.removeEventListener('change', onChange);
}
