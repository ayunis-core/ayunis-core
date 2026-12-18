import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import { useContentScrollHeader } from '@/shared/lib/use-content-scroll-header';
import { PaneHeading } from '@/apps/outlook/ui/PaneHeading';

interface PaneHistoryProps {
  readonly onBack: () => void;
  readonly onSignOut: () => void;
  readonly empty: boolean;
  readonly children: ReactNode;
}

function HistoryHeader({
  onBack,
  onSignOut,
}: Pick<PaneHistoryProps, 'onBack' | 'onSignOut'>) {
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

/** The pane's frame around the package history: its heading, then the chats. */
export function PaneChatHistory(props: PaneHistoryProps) {
  const header = <HistoryHeader {...props} />;
  return props.empty ? (
    <EmptyHistoryFrame header={header}>{props.children}</EmptyHistoryFrame>
  ) : (
    <HistoryFrame header={header}>{props.children}</HistoryFrame>
  );
}

function EmptyHistoryFrame({
  header,
  children,
}: Readonly<{ header: ReactNode; children: ReactNode }>) {
  return (
    <div className="absolute inset-0 flex flex-col">
      <div className="outlook-page-header">{header}</div>
      <div className="flex min-h-0 w-full flex-1 overflow-y-auto">
        <div className="m-auto flex w-full justify-center pb-20">
          {children}
        </div>
      </div>
    </div>
  );
}

function HistoryFrame({
  header,
  children,
}: Readonly<{ header: ReactNode; children: ReactNode }>) {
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
