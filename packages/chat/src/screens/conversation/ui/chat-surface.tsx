import {
  useCallback,
  useRef,
  type MouseEvent,
  type ReactNode,
  type UIEvent,
} from 'react';
import { ArrowDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import { useAutoScroll } from '#/screens/conversation/lib/use-auto-scroll.ts';
import { useContentScrollHeader } from '#/shared/lib/use-content-scroll-header.ts';

interface ChatSurfaceProps {
  readonly header: ReactNode;
  readonly content: ReactNode;
  readonly composer: ReactNode;
  readonly resetKey: unknown;
}

/** The conversation's scrolling frame: header over the timeline, composer below. */
export function ChatSurface({
  header,
  content,
  composer,
  resetKey,
}: ChatSurfaceProps) {
  const {
    setScrollRef,
    onScroll,
    headerScrolled,
    hasScrolledUp,
    jumpToLatest,
    composerRef,
  } = useChatScroll(content, resetKey);

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden rounded-t-xl pb-2 sm:pb-4">
      <div className="content-scroll-region relative flex min-h-0 flex-1 flex-col">
        <div
          className="content-scroll-viewport min-h-0 flex-1 overflow-x-hidden overflow-y-auto w-full"
          ref={setScrollRef}
          onScroll={onScroll}
        >
          <div className="content-scroll-header-offset" aria-hidden />
          <div className="mx-auto w-full max-w-[800px]">{content}</div>
        </div>
        <div
          className="content-scroll-header"
          data-scrolled={headerScrolled ? 'true' : 'false'}
        >
          {header}
        </div>
        {hasScrolledUp && <JumpToLatestButton onClick={jumpToLatest} />}
      </div>
      <div
        ref={composerRef}
        className="sticky bottom-0 z-10 mx-auto w-full min-w-0 max-w-[800px] flex-shrink-0 bg-background"
      >
        {composer}
      </div>
    </div>
  );
}

function JumpToLatestButton({
  onClick,
}: {
  readonly onClick: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  const { t } = useTranslation('chat');
  return (
    <div className="absolute bottom-3 left-1/2 z-10 -translate-x-1/2">
      <Button
        variant="outline"
        size="icon"
        aria-label={t('chat.scrollToBottom')}
        onClick={onClick}
      >
        <ArrowDown />
      </Button>
    </div>
  );
}

function useChatScroll(content: ReactNode, resetKey: unknown) {
  const {
    scrollRef: autoScrollRef,
    handleScroll,
    hasScrolledUp,
    scrollToBottom,
  } = useAutoScroll(content, resetKey);
  const {
    scrollRef: headerScrollRef,
    headerScrolled,
    onScroll: onHeaderScroll,
  } = useContentScrollHeader(resetKey);

  const setScrollRef = useCallback(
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
  const { composerRef, jumpToLatest } = useJumpToLatest(scrollToBottom);
  return {
    setScrollRef,
    onScroll,
    headerScrolled,
    hasScrolledUp,
    composerRef,
    jumpToLatest,
  };
}

function useJumpToLatest(scrollToBottom: () => void) {
  const composerRef = useRef<HTMLDivElement>(null);

  const jumpToLatest = (event: MouseEvent<HTMLButtonElement>) => {
    scrollToBottom();
    // The arrow unmounts at the end, so a keyboard user's focus would fall to
    // the document; the composer is the next stop in tab order. Pointer
    // clicks keep focus as is so touch keyboards don't open.
    if (event.detail === 0) {
      composerRef.current?.querySelector('textarea')?.focus();
    }
  };
  return { composerRef, jumpToLatest };
}
