import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useContentScrollHeader } from '@ayunis/chat/surface';
import { History } from '@ayunis/chat/ui';
import { Button } from '@ayunis/ui/components/button';
import { PaneHeading } from './chat-pane-heading';

export interface HistoryViewProps {
  readonly onSelect: (threadId: string) => void;
  /** Back to start and the empty history's New chat; both keep the draft. */
  readonly onBack: () => void;
  readonly onSignOut: () => void;
  readonly onThreadDeleted: (threadId: string) => void;
}

function HistoryHeader({
  onBack,
  onSignOut,
}: Pick<HistoryViewProps, 'onBack' | 'onSignOut'>) {
  const { t } = useTranslation('chats');
  return (
    <PaneHeading
      title={t('page.title')}
      actions={
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            data-testid="embedded-back-to-start"
            onClick={onBack}
          >
            {t('page.embedded.backToStart')}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            data-testid="embedded-sign-out"
            onClick={onSignOut}
          >
            {t('page.embedded.signOut')}
          </Button>
        </div>
      }
    />
  );
}

/** The session's chats under the pane's heading, or a full-pane empty state. */
export function HistoryView(props: HistoryViewProps) {
  const [empty, setEmpty] = useState(false);
  const header = <HistoryHeader {...props} />;
  const Frame = empty ? EmptyHistoryFrame : HistoryFrame;
  return (
    <Frame header={header}>
      <History.Root
        onSelect={props.onSelect}
        onEmptyChange={setEmpty}
        onThreadDeleted={props.onThreadDeleted}
      >
        <History.LoadError />
        <History.Loading />
        <History.Empty onNewChat={props.onBack} />
        <History.List />
        <History.Pagination compact />
      </History.Root>
    </Frame>
  );
}

interface FrameProps {
  readonly header: ReactNode;
  readonly children: ReactNode;
}

function EmptyHistoryFrame({ header, children }: FrameProps) {
  return (
    <div className="absolute inset-0 flex flex-col">
      <div className="sticky top-0 z-10 mb-1.5 w-full shrink-0 bg-background px-3 pt-2">
        {header}
      </div>
      <div className="flex min-h-0 w-full flex-1 overflow-y-auto">
        <div className="m-auto flex w-full justify-center pb-20">
          {children}
        </div>
      </div>
    </div>
  );
}

function HistoryFrame({ header, children }: FrameProps) {
  const { scrollRef, headerScrolled, onScroll } = useContentScrollHeader();
  return (
    <div className="absolute inset-0 flex min-h-0 flex-col pb-4">
      <div className="content-scroll-region relative flex min-h-0 flex-1 flex-col">
        <div
          ref={scrollRef}
          className="content-scroll-viewport min-h-0 w-full flex-1 overflow-x-hidden overflow-y-auto"
          onScroll={onScroll}
        >
          <div className="content-scroll-header-offset" aria-hidden />
          <div className="mx-auto w-full min-w-0 max-w-[800px] px-1 pb-3 sm:px-2">
            {children}
          </div>
        </div>
        <div
          className="content-scroll-header"
          data-scrolled={headerScrolled ? 'true' : 'false'}
        >
          {header}
        </div>
      </div>
    </div>
  );
}
