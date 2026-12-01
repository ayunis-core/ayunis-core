import { History, LogOut, MessageSquarePlus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { CompactChatFrameProps } from '@ayunis/chat/surface';
import { Button } from '@ayunis/ui/components/button';

type HeaderProps = Pick<
  CompactChatFrameProps,
  'view' | 'newChat' | 'showHistory' | 'signOut'
>;
type FrameProps = HeaderProps &
  Pick<CompactChatFrameProps, 'error' | 'dismissError' | 'renderScreen'>;

export function WordPaneFrame({
  view,
  error,
  dismissError,
  newChat,
  showHistory,
  signOut,
  renderScreen,
}: FrameProps) {
  const { t } = useTranslation('word');
  return (
    <div className="flex h-full flex-col bg-background">
      <PaneHeader
        view={view}
        newChat={newChat}
        showHistory={showHistory}
        signOut={signOut}
      />
      {error && (
        <div className="flex items-center justify-between gap-2 px-3 py-1">
          <p role="alert" className="text-sm text-destructive">
            {t('frame.requestFailed')}
          </p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={dismissError}
          >
            {t('frame.dismiss')}
          </Button>
        </div>
      )}
      <main
        className={
          view.kind === 'history'
            ? 'min-h-0 flex-1 overflow-y-auto p-2'
            : 'isolate flex min-h-0 flex-1 flex-col overflow-hidden'
        }
      >
        {renderScreen()}
      </main>
    </div>
  );
}

function PaneHeader({ view, newChat, showHistory, signOut }: HeaderProps) {
  const { t } = useTranslation('word');
  return (
    <header className="flex shrink-0 items-center gap-1 border-b px-3 py-2">
      <p className="min-w-0 flex-1 truncate text-sm font-medium">Ayunis Core</p>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={t('frame.newChat')}
        onClick={newChat}
        disabled={view.kind === 'new'}
      >
        <MessageSquarePlus aria-hidden />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={t('frame.history')}
        onClick={showHistory}
        disabled={view.kind === 'history'}
      >
        <History aria-hidden />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={t('frame.signOut')}
        onClick={signOut}
      >
        <LogOut aria-hidden />
      </Button>
    </header>
  );
}
