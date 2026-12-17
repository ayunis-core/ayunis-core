import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { BookOpen, Globe, MessageSquareMore, Settings2 } from 'lucide-react';
import SettingsLayout from '@/pages/admin-settings/admin-settings-layout';
import { EmptyState } from '@/widgets/empty-state';
import {
  exampleChatbots,
  type Chatbot,
  type BotSettings,
} from '@/pages/admin-settings/chatbots-settings/model/chatbots';
import { ChatbotDetail } from './ChatbotDetail';
import { DraftDialog } from './DraftDialog';
import { ChatbotsList } from './ChatbotsList';

export default function ChatbotsSettingsPage({
  empty,
  botId,
}: Readonly<{ empty: boolean; botId?: string }>) {
  const navigate = useNavigate({ from: '/admin-settings/chatbots' });
  const { t } = useTranslation('admin-settings-layout');
  const [chatbots, setChatbots] = useState<Chatbot[]>(
    empty ? [] : exampleChatbots,
  );
  const [pending, setPending] = useState<Chatbot>();
  const first = chatbots.length === 0;
  const selected =
    pending && pending.id === botId
      ? pending
      : chatbots.find((bot) => bot.id === botId);

  function createDraft(draft: Chatbot, preview = false) {
    if (draft.name && draft.task) setChatbots((current) => [draft, ...current]);
    else setPending(draft);
    void navigate({
      search: (previous) => ({
        ...previous,
        tab: preview ? 'design' : undefined,
        bot: draft.id,
      }),
    });
  }
  function updateChatbot(id: string, fields: BotSettings) {
    if (pending?.id === id) {
      setChatbots((current) => [{ ...pending, ...fields }, ...current]);
      setPending(undefined);
      return;
    }
    setChatbots((current) =>
      current.map((bot) => (bot.id === id ? { ...bot, ...fields } : bot)),
    );
  }
  if (selected) {
    return (
      <ChatbotDetail
        key={selected.id}
        chatbot={selected}
        empty={empty}
        onSave={(fields) => updateChatbot(selected.id, fields)}
      />
    );
  }
  const action = <DraftDialog onCreate={createDraft} />;

  return (
    <SettingsLayout title={t('layout.chatbots')} action={!first && action}>
      {first ? (
        <FirstChatbot action={action} />
      ) : (
        <ChatbotsList chatbots={chatbots} />
      )}
    </SettingsLayout>
  );
}

function FirstChatbot({ action }: Readonly<{ action: React.ReactNode }>) {
  const { t } = useTranslation('admin-settings-chatbots');
  return (
    <EmptyState
      testId="chatbots-empty"
      icon={MessageSquareMore}
      title={t('empty.title')}
      description={t('empty.description')}
      steps={[
        {
          icon: Settings2,
          title: t('empty.setup'),
          description: t('empty.setupHint'),
        },
        {
          icon: BookOpen,
          title: t('empty.knowledge'),
          description: t('empty.knowledgeHint'),
        },
        {
          icon: Globe,
          title: t('empty.publish'),
          description: t('empty.publishHint'),
        },
      ]}
      action={action}
    />
  );
}
