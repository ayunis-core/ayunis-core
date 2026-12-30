import type { RefObject } from 'react';
import { Loader2, Square, Volume2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@ayunis/ui/components/button';
import { cn } from '@ayunis/ui/lib/cn';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@ayunis/ui/components/tooltip';
import { useReadAloudEnabled } from '#/features/read-aloud/api/use-read-aloud-enabled.ts';
import { useReadAloud } from '#/features/read-aloud/lib/use-read-aloud.ts';
import { speakableMessageText } from '#/features/read-aloud/lib/speakable-message-text.ts';

interface ReadAloudButtonProps {
  readonly messageKey: string;
  readonly contentRef: RefObject<HTMLDivElement | null>;
  readonly className?: string;
}

export default function ReadAloudButton({
  messageKey,
  contentRef,
  className,
}: ReadAloudButtonProps) {
  const { t } = useTranslation('chat');
  const readAloudEnabled = useReadAloudEnabled();
  const { status, toggle } = useReadAloud(messageKey);
  const label =
    status === 'idle' ? t('chat.readAloud') : t('chat.stopReadingAloud');

  if (!readAloudEnabled) return null;

  const handleClick = () => {
    toggle(() =>
      contentRef.current ? speakableMessageText(contentRef.current) : '',
    );
  };

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn('h-7 w-7 mt-1', className)}
          onClick={handleClick}
          aria-label={label}
          aria-pressed={status !== 'idle'}
          data-testid="assistant-read-aloud"
          data-status={status}
        >
          {status === 'idle' && <Volume2 className="h-3.5 w-3.5" />}
          {status === 'loading' && (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          )}
          {status === 'playing' && (
            <Square className="h-3.5 w-3.5 fill-current" />
          )}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
