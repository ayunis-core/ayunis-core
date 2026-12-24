import { useTranslation } from 'react-i18next';
import type { ChatViewConfig } from '#/shared/config/chat-config.ts';
import { Notices, useThreadModel } from '#/parts/notices/index.ts';
import { ConfiguredComposer } from '#/screens/composer/index.ts';

/**
 * The composer of the open chat with its notices, or the offer of a new
 * chat when the chat's model is no longer available.
 */
export function ConversationComposer({
  config,
}: Readonly<{ config: ChatViewConfig }>) {
  const { t } = useTranslation('chat');
  const { unavailable } = useThreadModel();
  const { onNavigate } = config.events;
  if (unavailable) {
    return <Notices.UnavailableModel onNewChat={config.events.onNewChat} />;
  }
  return (
    <>
      <p className="mb-2 text-center text-xs text-muted-foreground">
        {t('chat.inputDisclaimer')}
      </p>
      <Notices.AcademyGate
        className="mb-2"
        onOpenAcademy={
          onNavigate ? () => onNavigate({ kind: 'academy' }) : undefined
        }
      />
      <Notices.ProviderFault />
      <ConfiguredComposer config={config} />
    </>
  );
}
