import { useTranslation } from 'react-i18next';
import { ShieldCheck } from 'lucide-react';
import { Badge } from '@ayunis/ui/components/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@ayunis/ui/components/tooltip';
import { useThread } from '#/engine/index.ts';

/** Marks an anonymous chat; nothing for any other. */
export function AnonymousBadge({
  className,
}: Readonly<{ className?: string }>) {
  const { t } = useTranslation('chat');
  const thread = useThread();
  if (thread.kind !== 'thread' || !thread.thread.isAnonymous) return null;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant="secondary" className={className}>
          <ShieldCheck className="h-3 w-3" />
          {t('chat.anonymousMode')}
        </Badge>
      </TooltipTrigger>
      <TooltipContent>{t('chat.anonymousModeTooltip')}</TooltipContent>
    </Tooltip>
  );
}
