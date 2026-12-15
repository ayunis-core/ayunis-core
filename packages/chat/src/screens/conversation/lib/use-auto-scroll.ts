import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Custom hook for managing auto-scroll behavior in a scrollable container.
 * Automatically scrolls to the bottom when content changes, but stops if the user scrolls up.
 * Resumes auto-scrolling when the user scrolls back to the bottom.
 *
 * @param content - The content that triggers auto-scrolling when it changes
 * @returns Object containing the ref for the scrollable element and scroll handler
 */
export function useAutoScroll(
  content: string | React.ReactNode,
  resetKey?: unknown,
) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const motion = useRef<ScrollMotion>({ goal: null, frame: null });
  const previousTop = useRef(0);
  const [hasScrolledUp, setHasScrolledUp] = useState<boolean>(false);

  // Resume auto-scroll when the container is reused for a different thread
  const [prevResetKey, setPrevResetKey] = useState(resetKey);
  if (resetKey !== prevResetKey) {
    setPrevResetKey(resetKey);
    setHasScrolledUp(false);
  }

  useEffect(() => {
    const state = motion.current;
    state.goal = null;
    previousTop.current = 0;
    return () => stopFollowing(state);
  }, [resetKey]);

  const followContent = useCallback(() => {
    const view = scrollRef.current;
    if (!view || hasScrolledUp) return;
    followBottom(view, motion.current);
  }, [hasScrolledUp]);

  useEffect(() => {
    followContent();
  }, [content, followContent, resetKey]);

  useFollowResize(contentRef, hasScrolledUp, followContent);

  // Handle scroll events to detect if user is at bottom or has scrolled up
  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const target = e.target as HTMLDivElement;
    const isAtBottom =
      target.scrollTop + target.clientHeight >= target.scrollHeight - 1;
    // Intermediate positions during smooth following are not manual scrolls.
    if (isAtBottom) setHasScrolledUp(false);
    else if (target.scrollTop < previousTop.current) {
      stopFollowing(motion.current);
      setHasScrolledUp(true);
    }
    previousTop.current = target.scrollTop;
  };

  return {
    scrollRef,
    contentRef,
    handleScroll,
  };
}

interface ScrollMotion {
  goal: number | null;
  frame: number | null;
}

function stopFollowing(motion: ScrollMotion) {
  if (motion.frame !== null) cancelAnimationFrame(motion.frame);
  motion.frame = null;
}

function followBottom(view: HTMLDivElement, motion: ScrollMotion) {
  const goal = view.scrollHeight - view.clientHeight;
  if (motion.goal === goal) return;
  const distance = goal - view.scrollTop;
  const animate =
    motion.goal !== null &&
    distance > 0 &&
    distance < view.clientHeight &&
    window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches;
  motion.goal = goal;
  if (!animate) {
    stopFollowing(motion);
    view.scrollTop = goal;
  } else if (motion.frame === null) {
    glideToBottom(view, motion);
  }
}

// A critically damped spring preserves velocity as new lines move the target.
// Keep subpixel positions here because browsers can round scrollTop to pixels.
function glideToBottom(view: HTMLDivElement, motion: ScrollMotion) {
  const rate = 9;
  let position = view.scrollTop;
  let velocity = 0;
  let previousTime = performance.now();

  function tick(time: number) {
    const goal = motion.goal;
    if (goal === null) return;
    const seconds = Math.max(0, time - previousTime) / 1000;
    previousTime = time;
    const gap = goal - position;
    const decay = Math.exp(-rate * seconds);
    const change = (rate * gap - velocity) * seconds;
    position = goal - (gap + change) * decay;
    velocity = (velocity + rate * change) * decay;
    if (goal - position < 0.5) {
      view.scrollTop = goal;
      motion.frame = null;
      return;
    }
    // A downward gesture may have overtaken the spring between frames.
    if (position > view.scrollTop) view.scrollTop = position;
    motion.frame = requestAnimationFrame(tick);
  }
  motion.frame = requestAnimationFrame(tick);
}

function useFollowResize(
  contentRef: React.RefObject<HTMLDivElement | null>,
  hasScrolledUp: boolean,
  followContent: () => void,
) {
  useEffect(() => {
    if (
      !contentRef.current ||
      hasScrolledUp ||
      typeof ResizeObserver === 'undefined'
    ) {
      return;
    }

    // Text can grow between stream updates without re-rendering the surface.
    const observer = new ResizeObserver(followContent);
    observer.observe(contentRef.current);
    return () => observer.disconnect();
  }, [followContent, hasScrolledUp]);
}
