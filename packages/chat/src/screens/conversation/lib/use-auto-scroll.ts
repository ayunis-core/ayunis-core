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
  const [hasScrolledUp, setHasScrolledUp] = useState<boolean>(false);

  // Resume auto-scroll when the container is reused for a different thread
  const [prevResetKey, setPrevResetKey] = useState(resetKey);
  if (resetKey !== prevResetKey) {
    setPrevResetKey(resetKey);
    setHasScrolledUp(false);
  }

  const followContent = useCallback(() => {
    if (scrollRef.current && !hasScrolledUp) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [hasScrolledUp]);

  useEffect(() => {
    followContent();
  }, [content, followContent]);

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

  // Handle scroll events to detect if user is at bottom or has scrolled up
  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const target = e.target as HTMLDivElement;
    const isAtBottom =
      target.scrollTop + target.clientHeight >= target.scrollHeight - 1;
    setHasScrolledUp(!isAtBottom);
  };

  return {
    scrollRef,
    contentRef,
    handleScroll,
  };
}
