import { useCallback, useEffect, useRef, useState, type UIEvent } from 'react';

/**
 * Custom hook for managing auto-scroll behavior in a scrollable container.
 * Automatically scrolls to the bottom when content changes, but stops if the user scrolls up.
 * Resumes auto-scrolling when the user scrolls back to the bottom.
 *
 * @param content - The content that triggers auto-scrolling when it changes
 * @returns Object containing the ref for the scrollable element, scroll handler,
 * whether the user has scrolled up, and a jump back to the bottom
 */
export function useAutoScroll(content: unknown, resetKey?: unknown) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastScrollTopRef = useRef(0);
  const [hasScrolledUp, setHasScrolledUp] = useState<boolean>(false);

  // Resume auto-scroll when the container is reused for a different thread
  const [prevResetKey, setPrevResetKey] = useState(resetKey);
  if (resetKey !== prevResetKey) {
    setPrevResetKey(resetKey);
    setHasScrolledUp(false);
  }

  const pinToBottom = useCallback(() => {
    const element = scrollRef.current;
    if (!element) return;
    element.scrollTop = element.scrollHeight;
    lastScrollTopRef.current = element.scrollTop;
  }, []);

  // Auto-scroll to bottom when content changes (if user hasn't scrolled up)
  useEffect(() => {
    if (!hasScrolledUp) pinToBottom();
  }, [content, hasScrolledUp, pinToBottom]);

  // Handle scroll events to detect if user is at bottom or has scrolled up
  const handleScroll = useCallback((e: UIEvent<HTMLDivElement>) => {
    const target = e.target as HTMLDivElement;
    const isAtBottom =
      target.scrollTop + target.clientHeight >= target.scrollHeight - 1;
    // A programmatic scroll's event can arrive after streamed content has
    // grown below it; only a move above the last known position means the
    // user left the bottom.
    const movedUp = target.scrollTop < lastScrollTopRef.current;
    lastScrollTopRef.current = target.scrollTop;
    if (isAtBottom) setHasScrolledUp(false);
    else if (movedUp) setHasScrolledUp(true);
  }, []);

  const scrollToBottom = useCallback(() => {
    pinToBottom();
    setHasScrolledUp(false);
  }, [pinToBottom]);

  return {
    scrollRef,
    handleScroll,
    hasScrolledUp,
    scrollToBottom,
  };
}
