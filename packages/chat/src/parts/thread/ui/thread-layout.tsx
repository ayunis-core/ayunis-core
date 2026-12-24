import type { MouseEvent, ReactNode } from 'react';
import { ArrowDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import { cn } from '@ayunis/ui/lib/cn';
import { useThreadScroll } from '#/parts/thread/model/thread-scroll.ts';

interface ContainerProps {
  readonly className?: string;
  readonly children?: ReactNode;
}

/**
 * Scrolls the messages under the header and keeps the latest one in view
 * until the user scrolls up.
 */
export function Viewport({ className, children }: ContainerProps) {
  const scroll = useThreadScroll();
  return (
    <div
      ref={scroll.setViewport}
      onScroll={scroll.onScroll}
      className={cn(
        'content-scroll-viewport min-h-0 flex-1 overflow-x-hidden overflow-y-auto w-full',
        className,
      )}
      data-scrolled-up={scroll.hasScrolledUp}
    >
      <div className="content-scroll-header-offset" aria-hidden />
      <div className="mx-auto w-full max-w-[800px]">{children}</div>
    </div>
  );
}

/** Lies over the top of the viewport; marked once the messages scroll under it. */
export function Header({ className, children }: ContainerProps) {
  const { headerScrolled } = useThreadScroll();
  return (
    <div
      className={cn('content-scroll-header', className)}
      data-scrolled={headerScrolled ? 'true' : 'false'}
    >
      {children}
    </div>
  );
}

/** Stays below the viewport, e.g. for the composer. */
export function Footer({ className, children }: ContainerProps) {
  const { footerRef } = useThreadScroll();
  return (
    <div
      ref={footerRef}
      className={cn(
        'sticky bottom-0 z-10 mx-auto w-full min-w-0 max-w-[800px] flex-shrink-0 bg-background',
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * Jumps back to the latest message while the user views earlier ones. Place
 * it in the `Footer`, above which it shows.
 */
export function ScrollToBottom({
  className,
}: Readonly<{ className?: string }>) {
  const { t } = useTranslation('chat');
  const { hasScrolledUp, scrollToBottom, footerRef } = useThreadScroll();
  if (!hasScrolledUp) return null;
  const jumpToLatest = (event: MouseEvent<HTMLButtonElement>) => {
    scrollToBottom();
    // The arrow unmounts at the end, so a keyboard user's focus would fall to
    // the document; the composer is the next stop in tab order. Pointer
    // clicks keep focus as is so touch keyboards don't open.
    if (event.detail === 0) {
      footerRef.current?.querySelector('textarea')?.focus();
    }
  };
  return (
    <div
      className={cn(
        'absolute bottom-full left-1/2 z-10 mb-3 -translate-x-1/2',
        className,
      )}
    >
      <Button
        variant="outline"
        size="icon"
        aria-label={t('chat.scrollToBottom')}
        onClick={jumpToLatest}
      >
        <ArrowDown />
      </Button>
    </div>
  );
}
