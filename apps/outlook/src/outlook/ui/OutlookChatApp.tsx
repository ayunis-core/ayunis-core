import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import type { MeResponseDto } from '@ayunis/api-client/schemas';
import { OfficeChatPane } from '@ayunis/office-addin/chat-pane';
import type { OfficeAddinSession } from '@ayunis/office-addin/session';
import { currentOutlookItemKey } from '@/features/outlook-tools';
import { useEmailGreeting } from '@/outlook/lib/use-email-greeting';
import { watchOutlookItem } from '@/outlook/lib/watch-outlook-item';
import { OutlookThreadTools } from '@/outlook/ui/OutlookThreadTools';

type PaneProps = Readonly<{
  user: MeResponseDto;
  session: OfficeAddinSession;
  sessionKey: string;
}>;

export function OutlookChatApp(props: PaneProps) {
  const { t } = useTranslation('chat');
  const greeting = useEmailGreeting();
  useEffect(() => watchOutlookItem(), []);
  return (
    <OfficeChatPane
      {...props}
      testIdPrefix="outlook"
      greeting={greeting}
      starterPrompts={[
        t('newChat.embedded.prepareReply'),
        t('newChat.embedded.summarizeEmail'),
      ]}
      // The mail tools act only on the email a message was sent from,
      // even if the user moves on while its chat is being created.
      messageContext={currentOutlookItemKey}
      ThreadTools={OutlookThreadTools}
    />
  );
}
