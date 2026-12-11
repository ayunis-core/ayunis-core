import React from 'react';
import { useContentScrollHeader } from '@/shared/lib/use-content-scroll-header';

interface ContentAreaLayoutProps {
  contentHeader?: React.ReactNode;
  contentArea: React.ReactNode;
  className?: string;
  resetKey?: unknown;
  /**
   * When true, the content area is not constrained to the default max width,
   * allowing children to span the full width of the scroll region.
   */
  fullWidth?: boolean;
  /**
   * When true, the content area fills the height below the header instead of
   * scrolling as a whole; its children scroll their own overflow.
   */
  fillHeight?: boolean;
}

export const ContentAreaLayout: React.FC<ContentAreaLayoutProps> = ({
  contentHeader,
  contentArea,
  className = '',
  resetKey,
  fullWidth = false,
  fillHeight = false,
}) => {
  const { scrollRef, headerScrolled, onScroll } =
    useContentScrollHeader(resetKey);

  return (
    <div className={`flex min-h-0 flex-col absolute inset-0 pb-4 ${className}`}>
      <div className="content-scroll-region relative flex min-h-0 flex-1 flex-col">
        <div
          ref={scrollRef}
          className={`content-scroll-viewport min-h-0 flex-1 overflow-x-hidden w-full ${fillHeight ? 'flex flex-col overflow-y-hidden' : 'overflow-y-auto'}`}
          onScroll={onScroll}
        >
          {contentHeader && (
            <div className="content-scroll-header-offset" aria-hidden />
          )}
          <div
            className={`mx-auto w-full min-w-0 px-1 pb-3 sm:px-2 ${fullWidth ? '' : 'max-w-[800px]'} ${fillHeight ? 'flex min-h-0 flex-1 flex-col' : ''}`}
          >
            {contentArea}
          </div>
        </div>

        {contentHeader && (
          <div
            className="content-scroll-header"
            data-scrolled={headerScrolled ? 'true' : 'false'}
          >
            {contentHeader}
          </div>
        )}
      </div>
    </div>
  );
};

export default ContentAreaLayout;
