import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  type RefObject,
  type UIEvent,
} from 'react';
import { useContentScrollHeader } from '#/shared/lib/use-content-scroll-header.ts';
import { useAutoScroll } from '#/parts/thread/lib/use-auto-scroll.ts';

/** How the thread's viewport scrolls, shared by its header, footer and arrow. */
export interface ThreadScroll {
  readonly setViewport: (node: HTMLDivElement | null) => void;
  readonly onScroll: (event: UIEvent<HTMLDivElement>) => void;
  readonly headerScrolled: boolean;
  readonly hasScrolledUp: boolean;
  readonly scrollToBottom: () => void;
  readonly footerRef: RefObject<HTMLDivElement | null>;
}

export const ThreadScrollContext = createContext<ThreadScroll | null>(null);

export function useThreadScroll(): ThreadScroll {
  const scroll = useContext(ThreadScrollContext);
  if (!scroll) throw new Error('Render the part inside Thread.Root');
  return scroll;
}

/**
 * Follows the latest message whenever `content` changes, unless the user
 * scrolled up; a new `resetKey` (another thread) follows it again.
 */
export function useThreadScrollState(
  content: unknown,
  resetKey: unknown,
): ThreadScroll {
  const auto = useAutoScroll(content, resetKey);
  const header = useContentScrollHeader(resetKey);
  const footerRef = useRef<HTMLDivElement>(null);
  const { scrollRef: autoScrollRef, handleScroll } = auto;
  const { scrollRef: headerScrollRef, onScroll: onHeaderScroll } = header;
  const setViewport = useCallback(
    (node: HTMLDivElement | null) => {
      autoScrollRef.current = node;
      headerScrollRef.current = node;
    },
    [autoScrollRef, headerScrollRef],
  );
  const onScroll = useCallback(
    (event: UIEvent<HTMLDivElement>) => {
      handleScroll(event);
      onHeaderScroll(event);
    },
    [handleScroll, onHeaderScroll],
  );
  return useMemo(
    () => ({
      setViewport,
      onScroll,
      headerScrolled: header.headerScrolled,
      hasScrolledUp: auto.hasScrolledUp,
      scrollToBottom: auto.scrollToBottom,
      footerRef,
    }),
    [
      setViewport,
      onScroll,
      header.headerScrolled,
      auto.hasScrolledUp,
      auto.scrollToBottom,
    ],
  );
}
