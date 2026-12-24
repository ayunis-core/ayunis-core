import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Lock } from 'lucide-react';
import { Button } from '@ayunis/ui/components/button';
import { cn } from '@ayunis/ui/lib/cn';
import { useComposeLift } from '#/parts/new-chat/lib/use-compose-lift.ts';
import { useNewChat } from '#/parts/new-chat/model/new-chat-scope.ts';
import NewChatBackdrop from './NewChatBackdrop';

interface PartProps {
  readonly className?: string;
}

interface ContainerProps extends PartProps {
  readonly children?: ReactNode;
}

/**
 * The new chat's backdrop. It covers its whole positioned parent, so a host
 * header placed above the stage sits on it; it fades out once a start began.
 */
export function Backdrop() {
  const { backdrop } = useNewChat();
  if (backdrop.phase === 'hidden') return null;
  return (
    <NewChatBackdrop phase={backdrop.phase} onExitComplete={backdrop.hide} />
  );
}

/**
 * Fills the rest of its positioned, column-flex parent and holds the new
 * chat centered in it, lifted above the bottom; settling moves it down to
 * where the conversation's composer sits.
 */
export function Stage({ className, children }: ContainerProps) {
  const { settling } = useNewChat();
  const { stageRef, composeRef, liftPx } = useComposeLift(true, settling);
  return (
    <div
      ref={stageRef}
      className="relative flex min-h-0 flex-1 flex-col justify-end px-2 pb-2 sm:px-4 sm:pb-4"
      data-settling={settling}
    >
      <div
        ref={composeRef}
        className={cn(
          'new-chat-compose mx-auto w-full max-w-[800px]',
          settling ? 'new-chat-compose--settling' : 'new-chat-compose--idle',
        )}
        style={
          settling
            ? undefined
            : ({ '--new-chat-lift': `${liftPx}px` } as CSSProperties)
        }
      >
        <div
          className={cn(
            'new-chat-compose__content flex w-full flex-col gap-4 animate-in fade-in-0 slide-in-from-bottom-2 duration-700 fill-mode-both [animation-delay:200ms]',
            className,
          )}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

/** The new chat's title and subtitle; they fade out while it settles. */
export function Greeting({
  title,
  subtitle,
}: Readonly<{ title: string; subtitle?: string }>) {
  const { layout, settling } = useNewChat();
  return (
    <>
      <h1
        className={cn(
          'new-chat-greeting text-center font-bold',
          layout === 'narrow' ? 'text-xl' : 'text-2xl',
          settling && 'new-chat-greeting--exit',
        )}
        aria-hidden={settling}
      >
        {title}
      </h1>
      {subtitle && (
        <p
          className={cn(
            'new-chat-greeting text-center text-sm text-muted-foreground',
            settling && 'new-chat-greeting--exit',
          )}
          aria-hidden={settling}
        >
          {subtitle}
        </p>
      )}
    </>
  );
}

/** The starter prompts; gone once a start began. */
export function Starters({ className, children }: ContainerProps) {
  const { settling } = useNewChat();
  if (settling) return null;
  return (
    <div className={cn('flex flex-wrap justify-center gap-2', className)}>
      {children}
    </div>
  );
}

/** Sends `prompt` as the first message, on the composer's model. */
export function Starter({
  className,
  prompt,
  children,
}: ContainerProps & { readonly prompt: string }) {
  const { settling, selection, composer } = useNewChat();
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={className}
      disabled={settling || !selection.canStart}
      onClick={() => composer.current?.sendMessage(prompt)}
    >
      {children}
    </Button>
  );
}

/**
 * Holds the composer and what sits right above it. The disclaimer shows
 * above it while the new chat settles, as it does in a conversation.
 */
export function ComposerStack({ className, children }: ContainerProps) {
  const { t } = useTranslation('chat');
  const { layout, settling } = useNewChat();
  return (
    <div
      className={cn(
        'new-chat-input-stack relative w-full',
        layout !== 'narrow' && 'z-20',
        className,
      )}
    >
      <p
        className={cn(
          'new-chat-disclaimer absolute bottom-full left-0 right-0 mb-2 text-center text-xs text-muted-foreground',
          settling && 'new-chat-disclaimer--visible',
        )}
        aria-hidden={!settling}
      >
        {t('chat.inputDisclaimer')}
      </p>
      {children}
    </div>
  );
}

/**
 * Under the composer: its children and the privacy hint. It collapses while
 * the new chat settles, and in the narrow layout it leaves.
 */
export function Dock({ className, children }: ContainerProps) {
  const { t } = useTranslation('chat');
  const { layout, settling } = useNewChat();
  const narrow = layout === 'narrow';
  if (narrow && settling) return null;
  return (
    <div
      className={cn(
        'new-chat-dock-extras flex flex-col gap-4 overflow-hidden',
        !narrow && 'mt-4',
        settling && 'new-chat-dock-extras--collapsed',
        className,
      )}
      aria-hidden={settling}
    >
      {children}
      <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
        <Lock className="h-3 w-3 shrink-0" />
        <span>{t('newChat.privacyHint')}</span>
      </div>
    </div>
  );
}
