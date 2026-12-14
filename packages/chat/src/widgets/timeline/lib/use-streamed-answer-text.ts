import { useEffect, useState, useSyncExternalStore } from 'react';

const REVEAL_INTERVAL_MS = 32;
const STEPS_PER_SNAPSHOT = 3;
const MIN_STEP_LENGTH = 16;
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

interface Reveal {
  target: string;
  end: number;
  step: number;
  enabled: boolean;
}

export function useStreamedAnswerText(text: string, isStreaming: boolean) {
  const reducedMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    prefersReducedMotion,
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

  useEffect(() => {
    if (!reveal.enabled || reveal.end >= reveal.target.length) return;

    const timer = window.setTimeout(() => {
      setReveal((current) => (current === reveal ? advance(current) : current));
    }, REVEAL_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [reveal]);

  return enabled ? text.slice(0, reveal.end) : text;
}

function startReveal(target: string, from: number, enabled: boolean): Reveal {
  if (!enabled) return { target, end: target.length, step: 0, enabled };
  const step = Math.max(
    MIN_STEP_LENGTH,
    Math.ceil((target.length - from) / STEPS_PER_SNAPSHOT),
  );
  return advance({ target, end: from, step, enabled });
}

function advance(reveal: Reveal): Reveal {
  const end = Math.min(reveal.end + reveal.step, reveal.target.length);
  // Keep contiguous Markdown tokens and Unicode characters together.
  const restOfWord = /^\S*/u.exec(reveal.target.slice(end))?.[0].length ?? 0;
  return { ...reveal, end: end + restOfWord };
}

function prefersReducedMotion() {
  return window.matchMedia?.(REDUCED_MOTION_QUERY).matches ?? false;
}

function subscribeToReducedMotion(onChange: () => void) {
  const query = window.matchMedia?.(REDUCED_MOTION_QUERY);
  query?.addEventListener('change', onChange);
  return () => query?.removeEventListener('change', onChange);
}
