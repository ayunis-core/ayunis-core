import type { ReactNode } from 'react';
import { ArrowLeft, History, LogOut } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@ayunis/ui/components/tooltip';
import type { CompactChatView } from '@/shared/model/compact-navigation';

interface FrameProps {
  readonly namespace: string;
  readonly view: CompactChatView;
  readonly error: boolean;
  readonly onDismissError: () => void;
  readonly onBackToStart: () => void;
  readonly onHistory: () => void;
  readonly onSignOut: () => void;
  readonly children: ReactNode;
}

export function DefaultLayout(props: FrameProps) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <PaneHeader {...props} />
      {props.error && (
        <ErrorBanner
          namespace={props.namespace}
          onDismiss={props.onDismissError}
        />
      )}
      <div className="relative min-h-0 flex-1">{props.children}</div>
    </div>
  );
}

function PaneHeader(props: FrameProps) {
  const { t } = useTranslation([props.namespace, 'chats']);
  const viewingHistory = props.view.kind === 'history';
  return (
    <header className="flex shrink-0 items-center gap-2 border-b px-3 py-2">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <img
          src={`${import.meta.env.BASE_URL}assets/icon-64.png`}
          alt=""
          className="size-5 shrink-0 rounded-sm"
        />
        <p className="truncate text-sm font-medium">Ayunis Core</p>
      </div>
      <PaneHeaderAction
        testId={viewingHistory ? 'embedded-back-to-start' : 'embedded-history'}
        label={
          viewingHistory
            ? t('chats:page.embedded.backToStart')
            : t('frame.history')
        }
        icon={viewingHistory ? <ArrowLeft /> : <History />}
        onClick={viewingHistory ? props.onBackToStart : props.onHistory}
      />
      <PaneHeaderAction
        testId="embedded-sign-out"
        label={t('frame.signOut')}
        icon={<LogOut />}
        onClick={props.onSignOut}
      />
    </header>
  );
}

function PaneHeaderAction({
  label,
  testId,
  icon,
  onClick,
}: Readonly<{
  label: string;
  testId?: string;
  icon: ReactNode;
  onClick: () => void;
}>) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={label}
          data-testid={testId}
          onClick={onClick}
        >
          {icon}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={4} collisionPadding={8}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

function ErrorBanner({
  namespace,
  onDismiss,
}: Readonly<{ namespace: string; onDismiss: () => void }>) {
  const { t } = useTranslation(namespace);
  return (
    <div className="flex items-center justify-between gap-2 px-3 py-1">
      <p role="alert" className="text-sm text-destructive">
        {t('frame.requestFailed')}
      </p>
      <Button variant="ghost" size="sm" onClick={onDismiss}>
        {t('frame.dismiss')}
      </Button>
    </div>
  );
}
