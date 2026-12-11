import { useTranslation } from 'react-i18next';
import { AyunisProgressOrb } from '@/conversation/widgets/message-list/ui/AyunisProgressOrb';

/** Takes the response-start orb's place while the chat compacts its history. */
export function CompactionStatus() {
  const { t } = useTranslation('chat');
  return (
    <div
      role="status"
      className="flex items-start gap-2"
      data-testid="chat-compaction-status"
    >
      <div className="flex h-6 shrink-0 items-center">
        <AyunisProgressOrb isActive className="-ml-1" />
      </div>
      <span className="text-sm leading-6 text-muted-foreground">
        {t('chat.compacting')}
      </span>
    </div>
  );
}
